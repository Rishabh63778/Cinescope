import test, { beforeEach } from "node:test"
import assert from "node:assert/strict"
import ApiError from "../src/utils/apierror.js"
import { parseRecommendationFilters } from "../src/utils/recommendationParams.js"
import {
    computeCandidateSimilarity,
    getRecommendationTitleKey,
    mergeRecommendationCandidates,
    sanitizeRecommendationCandidate,
    toRecommendationItem
} from "../src/utils/recommendationItems.js"
import {
    buildRecommendationReason,
    rankRecommendationCandidates,
    RECOMMENDATION_RANKING_METHOD,
    RECOMMENDATION_RANKING_WEIGHTS
} from "../src/utils/recommendationRanking.js"
import {
    clearRecommendationCache,
    createTtlCache,
    getCachedSection,
    getOrLoadRecommendationProfile,
    getRecommendationCacheVersion,
    invalidateRecommendationCache,
    setCachedSection
} from "../src/services/recommendationCache.service.js"
import { RecommendationProvider } from "../src/providers/recommendations/recommendation.provider.js"
import {
    RECOMMENDATION_SOURCE_WEIGHTS,
    TMDBRecommendationProvider
} from "../src/providers/recommendations/tmdbRecommendationProvider.js"
import { getRecommendationProvider } from "../src/providers/recommendations/index.js"

const normalize = (value) => value

const makeMovie = (id, overrides = {}) => ({
    id,
    title: `Movie ${id}`,
    overview: `Overview ${id}`,
    poster: { path: `/poster-${id}.jpg` },
    backdrop: { path: `/backdrop-${id}.jpg` },
    releaseDate: "2020-05-01",
    rating: 8.1,
    voteCount: 900,
    popularity: 120,
    genreIds: [28, 18],
    genres: [{ id: 28, name: "Action" }, { id: 18, name: "Drama" }],
    type: "movie",
    ...overrides
})

const makeTv = (id, overrides = {}) => ({
    id,
    title: `Show ${id}`,
    name: `Show ${id}`,
    overview: `Show overview ${id}`,
    poster: { path: `/show-${id}.jpg` },
    backdrop: { path: `/show-backdrop-${id}.jpg` },
    releaseDate: "2021-02-03",
    firstAirDate: "2021-02-03",
    rating: 7.4,
    voteCount: 300,
    popularity: 80,
    genreIds: [10765, 18],
    genres: [{ id: 10765, name: "Sci-Fi & Fantasy" }, { id: 18, name: "Drama" }],
    type: "tv",
    mediaType: "tv",
    numberOfSeasons: 2,
    numberOfEpisodes: 16,
    ...overrides
})

const makeProfile = (overrides = {}) => ({
    hasWatched: true,
    hasFavourites: true,
    watchedKeys: new Set(),
    favouriteKeys: new Set(),
    consumedKeys: new Set(),
    genreAffinity: new Map([[18, 1], [28, 0.5]]),
    watchedGenreAffinity: new Map([[18, 1]]),
    favouriteGenreAffinity: new Map([[28, 1]]),
    watchedActorIds: new Set([7]),
    favouriteActorIds: new Set([7]),
    genreNameById: new Map([[18, "Drama"], [28, "Action"]]),
    actorTitleCounts: new Map([[7, 2]]),
    diaryTitles: [],
    favourites: [],
    topGenres: [],
    topActors: [],
    ...overrides
})

const makeFakeTmdb = () => {
    const calls = []
    const tmdb = {
        calls,
        getRecommendations: async (mediaType, tmdbId, page) => {
            calls.push(["recommendations", mediaType, tmdbId, page])
            return { results: [] }
        },
        getSimilar: async (mediaType, tmdbId, page) => {
            calls.push(["similar", mediaType, tmdbId, page])
            return { results: [] }
        },
        getActorCredits: async (personId) => {
            calls.push(["credits", personId])
            return []
        },
        discoverByGenre: async (mediaType, genreId, page) => {
            calls.push(["discover", mediaType, genreId, page])
            return { results: [] }
        },
        getTrending: async (mediaType) => {
            calls.push(["trending", mediaType])
            return {
                results: mediaType === "tv"
                    ? [makeTv(9002)]
                    : [makeMovie(9001)]
            }
        }
    }

    return tmdb
}

beforeEach(() => {
    clearRecommendationCache()
})

test("recommendation params apply safe defaults and reject invalid values", () => {
    assert.deepEqual(parseRecommendationFilters({}), {
        page: 1,
        limit: 20,
        mediaType: "all"
    })
    assert.deepEqual(parseRecommendationFilters({
        page: "3",
        limit: "50",
        mediaType: "TV"
    }), {
        page: 3,
        limit: 50,
        mediaType: "tv"
    })
    assert.deepEqual(parseRecommendationFilters({ type: "movie" }), {
        page: 1,
        limit: 20,
        mediaType: "movie"
    })
    assert.deepEqual(parseRecommendationFilters({ type: "all" }), {
        page: 1,
        limit: 20,
        mediaType: "all"
    })

    const invalidQueries = [
        { page: "0" },
        { page: "-1" },
        { page: "abc" },
        { page: "1.5" },
        { page: "100001" },
        { limit: "0" },
        { limit: "51" },
        { limit: "many" },
        { mediaType: "anime" },
        { type: "documentary" }
    ]

    invalidQueries.forEach((query) => {
        assert.throws(
            () => parseRecommendationFilters(query),
            (error) => error.statusCode === 400,
            JSON.stringify(query)
        )
    })
})

test("candidate sanitization clamps fields and rejects unsafe image paths", () => {
    const movie = sanitizeRecommendationCandidate({
        id: "550",
        type: "movie",
        title: "  Fight Club  ",
        overview: 123,
        poster_path: "//evil.example/poster.jpg",
        backdrop_path: "https://evil.example/backdrop.jpg",
        genre_ids: [18, 18, "x", -1],
        vote_average: 14,
        vote_count: -5,
        popularity: "not-a-number",
        sources: [{ type: "genre", weight: 0.55, genre: { id: 18, name: "Drama" } }]
    })

    assert.equal(movie.tmdbId, 550)
    assert.equal(movie.mediaType, "movie")
    assert.equal(movie.title, "Fight Club")
    assert.equal(movie.overview, "")
    assert.equal(movie.posterPath, null)
    assert.equal(movie.backdropPath, null)
    assert.deepEqual(movie.genreIds, [18])
    assert.equal(movie.voteAverage, 10)
    assert.equal(movie.voteCount, 0)
    assert.equal(movie.popularity, null)
    assert.equal(movie.sources.length, 1)

    const show = sanitizeRecommendationCandidate({
        id: 1399,
        type: "tv",
        name: "Show",
        first_air_date: "2011-04-17",
        poster_path: "/show.jpg",
        genres: [{ id: 18, name: "Drama" }]
    })

    assert.equal(show.mediaType, "tv")
    assert.equal(show.firstAirDate, "2011-04-17")
    assert.equal(show.releaseDate, "2011-04-17")
    assert.equal(show.posterPath, "/show.jpg")
    assert.equal(sanitizeRecommendationCandidate({ id: 0 }), null)
    assert.equal(sanitizeRecommendationCandidate({ id: "nope" }), null)
    assert.equal(getRecommendationTitleKey("tv", 5), "tv:5")
})

test("candidate merging deduplicates sources and recomputes similarity", () => {
    const first = sanitizeRecommendationCandidate({
        id: 700,
        title: "Merged",
        sources: [{
            type: "recommendation",
            weight: 0.92,
            seed: { tmdbId: 1, mediaType: "movie", title: "Seed One" }
        }]
    })
    const duplicate = sanitizeRecommendationCandidate({
        id: 700,
        title: "Merged",
        overview: "Filled in later",
        sources: [{
            type: "recommendation",
            weight: 0.92,
            seed: { tmdbId: 1, mediaType: "movie", title: "Seed One" }
        }]
    })
    const extra = sanitizeRecommendationCandidate({
        id: 700,
        title: "Merged",
        sources: [{
            type: "genre",
            weight: 0.55,
            genre: { id: 18, name: "Drama" }
        }],
        genre_ids: [18, 18]
    })
    const merged = mergeRecommendationCandidates(
        mergeRecommendationCandidates(first, duplicate),
        extra
    )

    assert.equal(merged.sources.length, 2)
    assert.equal(merged.overview, "Filled in later")
    assert.deepEqual(merged.genreIds, [18])
    assert.equal(merged.similarity, 0.97)
    assert.equal(computeCandidateSimilarity(merged), 0.97)
    assert.equal(computeCandidateSimilarity(first), 0.92)
    assert.equal(computeCandidateSimilarity({ sources: [] }), 0)
})

test("final recommendation items expose the shared movie and TV contract", () => {
    const movieItem = toRecommendationItem(makeMovie(101), {
        recommendationReason: "Because you watched Seed",
        recommendationScore: 81.2,
        rankingSignals: { similarity: 0.92 },
        source: "recommendation"
    })

    assert.equal(movieItem.tmdbId, 101)
    assert.equal(movieItem.mediaType, "movie")
    assert.equal(movieItem.title, "Movie 101")
    assert.equal(movieItem.overview, "Overview 101")
    assert.equal(movieItem.posterPath, "/poster-101.jpg")
    assert.equal(movieItem.backdropPath, "/backdrop-101.jpg")
    assert.equal(movieItem.releaseDate, "2020-05-01")
    assert.deepEqual(movieItem.genreIds, [28, 18])
    assert.equal(movieItem.voteAverage, 8.1)
    assert.equal(movieItem.popularity, 120)
    assert.equal(movieItem.recommendationReason, "Because you watched Seed")
    assert.equal(movieItem.recommendationScore, 81.2)
    assert.deepEqual(movieItem.rankingSignals, { similarity: 0.92 })
    assert.equal(movieItem.source, "recommendation")
    assert.equal(movieItem.id, 101)
    assert.equal(movieItem.type, "movie")
    assert.equal(movieItem.year, 2020)
    assert.equal(movieItem.rating, 8.1)
    assert.deepEqual(movieItem.genre, ["Action", "Drama"])
    assert.match(movieItem.poster.url, /\/w500\/poster-101\.jpg$/)
    assert.match(movieItem.backdrop.url, /\/w1280\/backdrop-101\.jpg$/)
    assert.equal("firstAirDate" in movieItem, true)
    assert.equal(movieItem.firstAirDate, null)

    const showItem = toRecommendationItem(makeTv(202), {
        recommendationReason: "Because you watched a show",
        source: "similar"
    })

    assert.equal(showItem.tmdbId, 202)
    assert.equal(showItem.mediaType, "tv")
    assert.equal(showItem.firstAirDate, "2021-02-03")
    assert.equal(showItem.releaseDate, "2021-02-03")
    assert.equal(showItem.name, "Show 202")
    assert.equal(showItem.numberOfSeasons, 2)
    assert.equal(showItem.seasonCount, 2)
    assert.equal(showItem.source, "similar")
})

test("weighted ranking is centralized, deterministic and transparent", () => {
    const weights = RECOMMENDATION_RANKING_WEIGHTS
    const weightSum = Object.values(weights).reduce((sum, value) => sum + value, 0)

    assert.equal(RECOMMENDATION_RANKING_METHOD, "weighted-transparent-signals")
    assert.ok(Math.abs(weightSum - 1) < 1e-9)
    assert.deepEqual(weights, {
        similarity: 0.32,
        genreMatch: 0.24,
        favouriteSimilarity: 0.16,
        watchedSimilarity: 0.16,
        popularity: 0.06,
        voteAverage: 0.06
    })

    const seed = { tmdbId: 1, mediaType: "movie", title: "Seed" }
    const source = [{ type: "recommendation", weight: 0.92, seed }]
    const strong = sanitizeRecommendationCandidate({
        id: 11,
        title: "Strong Match",
        genres: [{ id: 18, name: "Drama" }],
        vote_average: 8.6,
        vote_count: 1200,
        popularity: 180,
        sources: source,
        known_actor_ids: [7]
    })
    const weak = sanitizeRecommendationCandidate({
        id: 12,
        title: "Weak Match",
        genres: [{ id: 99, name: "Horror" }],
        vote_average: 4.5,
        vote_count: 8,
        popularity: 3,
        sources: source
    })
    const profile = makeProfile()
    const ranked = rankRecommendationCandidates([weak, strong], { profile })

    assert.equal(ranked[0].tmdbId, 11)
    assert.ok(ranked[0].recommendationScore > ranked[1].recommendationScore)
    assert.ok(ranked[0].rankingSignals.similarity > 0)
    assert.ok(ranked[0].rankingSignals.genreMatch > ranked[1].rankingSignals.genreMatch)
    assert.ok(ranked[0].rankingSignals.favouriteSimilarity > 0)
    assert.ok(ranked[0].rankingSignals.watchedSimilarity > 0)
    assert.deepEqual(
        rankRecommendationCandidates([weak, strong], { profile }).map((item) => item.tmdbId),
        [11, 12]
    )

    const tieA = sanitizeRecommendationCandidate({
        id: 22,
        title: "Beta",
        vote_average: 8,
        vote_count: 100,
        popularity: 50,
        sources: [{ type: "fallback", weight: 0 }]
    })
    const tieB = sanitizeRecommendationCandidate({
        id: 21,
        title: "Alpha",
        vote_average: 8,
        vote_count: 100,
        popularity: 50,
        sources: [{ type: "fallback", weight: 0 }]
    })
    const emptyProfile = makeProfile({
        hasWatched: false,
        hasFavourites: false,
        genreAffinity: new Map(),
        watchedGenreAffinity: new Map(),
        favouriteGenreAffinity: new Map(),
        watchedActorIds: new Set(),
        favouriteActorIds: new Set()
    })

    assert.deepEqual(
        rankRecommendationCandidates([tieA, tieB], { profile: emptyProfile })
            .map((item) => item.tmdbId),
        [21, 22]
    )
})

test("reason builder produces section-specific transparent explanations", () => {
    const seed = { tmdbId: 1, mediaType: "movie", title: "Seed Movie" }
    const profile = makeProfile({
        watchedKeys: new Set(["movie:1"]),
        favouriteKeys: new Set(["movie:1"])
    })
    const candidate = sanitizeRecommendationCandidate({
        id: 50,
        title: "Candidate",
        genres: [{ id: 18, name: "Drama" }],
        sources: [{
            type: "recommendation",
            weight: 0.92,
            seed
        }],
        seed_genre_ids: [18]
    })
    const actorCandidate = sanitizeRecommendationCandidate({
        id: 51,
        title: "Actor Candidate",
        genres: [{ id: 18, name: "Drama" }],
        sources: [{
            type: "actor",
            weight: 0.72,
            actor: { id: 7, name: "Jane Star" }
        }]
    })
    const genreCandidate = sanitizeRecommendationCandidate({
        id: 52,
        title: "Genre Candidate",
        genres: [{ id: 18, name: "Drama" }],
        sources: [{
            type: "genre",
            weight: 0.55,
            genre: { id: 18, name: "Drama" }
        }]
    })
    const fallbackCandidate = sanitizeRecommendationCandidate({
        id: 53,
        title: "Trending Candidate",
        sources: [{ type: "fallback", weight: 0 }]
    })

    const reasons = [
        buildRecommendationReason(candidate, { section: "recommended", profile }),
        buildRecommendationReason(candidate, { section: "because-you-watched", profile }),
        buildRecommendationReason(candidate, { section: "favourites", profile }),
        buildRecommendationReason(actorCandidate, { section: "actors", profile }),
        buildRecommendationReason(genreCandidate, { section: "genres", profile }),
        buildRecommendationReason(fallbackCandidate, { section: "recommended", profile, fallback: true }),
        buildRecommendationReason(fallbackCandidate, { section: "genres", profile, fallback: true })
    ]

    assert.match(reasons[0], /watched and saved Seed Movie/)
    assert.match(reasons[1], /Because you watched Seed Movie/)
    assert.match(reasons[2], /Because you saved Seed Movie to favourites/)
    assert.match(reasons[3], /More from Jane Star, who appears in 2 titles/)
    assert.match(reasons[4], /Matches your preferred genre: Drama/)
    assert.equal(reasons[5], "Trending pick to get you started")
    assert.equal(reasons[6], "Popular pick while we learn your favourite genres")

    reasons.forEach((reason) => {
        assert.doesNotMatch(reason, /machine learning|\bAI\b|neural|algorithmic model/i)
    })
})

test("TTL cache expires entries, evicts oldest keys and deletes by prefix", () => {
    let now = 1000
    const cache = createTtlCache({
        ttlMs: 100,
        maxEntries: 3,
        now: () => now
    })

    cache.set("a", 1)
    cache.set("b", 2)
    assert.equal(cache.get("a"), 1)
    assert.equal(cache.size(), 2)

    cache.set("c", 3)
    cache.set("short", "value", 10)
    assert.equal(cache.get("a"), null)
    assert.equal(cache.get("b"), 2)
    assert.equal(cache.get("c"), 3)
    assert.equal(cache.get("short"), "value")

    now += 11
    assert.equal(cache.get("short"), null)
    assert.equal(cache.get("b"), 2)

    now += 90
    assert.equal(cache.get("b"), null)
    assert.equal(cache.get("c"), null)

    cache.set("user1:section", 1)
    cache.set("user2:section", 2)
    assert.equal(cache.deleteByPrefix("user1:"), 1)
    assert.equal(cache.get("user1:section"), null)
    assert.equal(cache.get("user2:section"), 2)
})

test("profile cache deduplicates in-flight loads and guards against invalidation races", async () => {
    let loadCount = 0
    const loader = async () => {
        loadCount += 1
        return { userId: "u1", version: loadCount }
    }

    const [first, second] = await Promise.all([
        getOrLoadRecommendationProfile("u1", loader),
        getOrLoadRecommendationProfile("u1", loader)
    ])

    assert.equal(loadCount, 1)
    assert.equal(first, second)

    const cached = await getOrLoadRecommendationProfile("u1", loader)
    assert.equal(loadCount, 1)
    assert.equal(cached, first)

    invalidateRecommendationCache("u1")
    const refreshed = await getOrLoadRecommendationProfile("u1", loader)

    assert.equal(loadCount, 2)
    assert.notEqual(refreshed, first)

    clearRecommendationCache()

    let resolveStale
    let staleLoadCount = 0
    const stalePromise = getOrLoadRecommendationProfile("u2", () => {
        staleLoadCount += 1
        return new Promise((resolve) => {
            resolveStale = resolve
        })
    })

    invalidateRecommendationCache("u2")
    const freshPromise = getOrLoadRecommendationProfile("u2", async () => {
        staleLoadCount += 1
        return { fresh: true }
    })
    const fresh = await freshPromise

    resolveStale({ stale: true })
    await stalePromise

    const afterStale = await getOrLoadRecommendationProfile("u2", async () => {
        staleLoadCount += 1
        return { unexpected: true }
    })

    assert.equal(staleLoadCount, 2)
    assert.deepEqual(fresh, { fresh: true })
    assert.deepEqual(afterStale, { fresh: true })

    let failedLoads = 0
    await getOrLoadRecommendationProfile("u3", async () => {
        failedLoads += 1
        return { favouriteLoadFailed: true }
    })
    await getOrLoadRecommendationProfile("u3", async () => {
        failedLoads += 1
        return { favouriteLoadFailed: false }
    })
    assert.equal(failedLoads, 2, "Incomplete favourite profiles must not be cached")
})

test("section cache rejects writes from a stale cache version", () => {
    const filters = { page: 1, limit: 20, mediaType: "all" }
    const version = getRecommendationCacheVersion("u1")

    setCachedSection("u1", "recommended", filters, { items: ["one"] }, version)
    assert.deepEqual(getCachedSection("u1", "recommended", filters), { items: ["one"] })

    invalidateRecommendationCache("u1")
    assert.equal(getCachedSection("u1", "recommended", filters), null)
    assert.equal(getRecommendationCacheVersion("u1"), version + 1)

    setCachedSection("u1", "recommended", filters, { items: ["stale"] }, version)
    assert.equal(getCachedSection("u1", "recommended", filters), null)

    setCachedSection(
        "u1",
        "recommended",
        filters,
        { items: ["fresh"] },
        getRecommendationCacheVersion("u1")
    )
    assert.deepEqual(getCachedSection("u1", "recommended", filters), { items: ["fresh"] })
    assert.equal(
        getCachedSection("u1", "recommended", { ...filters, page: 2 }),
        null
    )
    assert.equal(
        getCachedSection("u1", "recommended", { ...filters, mediaType: "tv" }),
        null
    )
})

test("TMDB provider falls back to trending for new users and keeps both media types", async () => {
    const tmdb = makeFakeTmdb()
    const provider = new TMDBRecommendationProvider({ tmdb })
    const result = await provider.getRecommended(makeProfile({
        diaryTitles: [],
        favourites: [],
        topGenres: [],
        topActors: [],
        hasWatched: false,
        hasFavourites: false
    }))

    assert.equal(result.fallback, true)
    assert.equal(result.reason, "no-activity")
    assert.equal(result.personalized, false)
    assert.deepEqual(tmdb.calls, [["trending", "movie"], ["trending", "tv"]])
    assert.deepEqual(result.candidates.map((item) => item.mediaType).sort(), ["movie", "tv"])
    assert.ok(result.candidates.every((item) => (
        item.sources.length === 1
        && item.sources[0].type === "fallback"
        && item.sources[0].weight === RECOMMENDATION_SOURCE_WEIGHTS.fallback
    )))
})

test("TMDB provider builds seeded candidates with merged source signals", async () => {
    const tmdb = makeFakeTmdb()
    const seed = {
        tmdbId: 55,
        mediaType: "movie",
        title: "Seed 55",
        genres: [{ id: 18, name: "Drama" }]
    }
    const candidateA = makeMovie(501)
    const candidateB = makeMovie(502)
    const candidateC = makeTv(503)
    const calls = []

    tmdb.getRecommendations = normalize(async (mediaType, tmdbId, page) => {
        calls.push(["recommendations", mediaType, tmdbId, page])
        return { results: [candidateA, candidateB] }
    })
    tmdb.getSimilar = normalize(async (mediaType, tmdbId, page) => {
        calls.push(["similar", mediaType, tmdbId, page])
        return { results: [candidateA, candidateC] }
    })

    const provider = new TMDBRecommendationProvider({ tmdb })
    const result = await provider.getBecauseYouWatched(makeProfile({
        diaryTitles: [seed]
    }))

    assert.equal(result.fallback, false)
    assert.equal(result.reason, null)
    assert.equal(result.candidates.length, 3)
    assert.deepEqual(calls, [
        ["recommendations", "movie", 55, 1],
        ["similar", "movie", 55, 1]
    ])

    const merged = result.candidates.find((item) => item.tmdbId === 501)
    const sources = merged.sources.map((source) => source.type).sort()

    assert.deepEqual(sources, ["recommendation", "similar"])
    assert.deepEqual(merged.seedGenreIds, [18])
    assert.equal(merged.similarity, 0.97)
    assert.equal(tmdb.calls.length, 0, "Overridden methods should be used")

    const becauseNoSeeds = await new TMDBRecommendationProvider({ tmdb: makeFakeTmdb() })
        .getBecauseYouWatched(makeProfile({ diaryTitles: [] }))
    assert.equal(becauseNoSeeds.reason, "no-diary")
    assert.equal(becauseNoSeeds.candidates.length, 0)
})

test("TMDB provider treats seed 404s as empty, rethrows real failures and degrades partial failures", async () => {
    const seed = {
        tmdbId: 60,
        mediaType: "movie",
        title: "Missing Seed",
        genres: []
    }
    const profile = makeProfile({ diaryTitles: [seed] })
    const notFoundTmdb = makeFakeTmdb()

    notFoundTmdb.getRecommendations = async () => {
        throw new ApiError(404, "Requested TMDB resource not found")
    }
    notFoundTmdb.getSimilar = async () => {
        throw new ApiError(404, "Requested TMDB resource not found")
    }

    const notFoundResult = await new TMDBRecommendationProvider({ tmdb: notFoundTmdb })
        .getBecauseYouWatched(profile)

    assert.equal(notFoundResult.candidates.length, 0)
    assert.equal(notFoundResult.reason, "no-matches")
    assert.equal(notFoundResult.fallback, false)

    const downTmdb = makeFakeTmdb()
    downTmdb.getRecommendations = async () => {
        throw new ApiError(503, "TMDB rate limit reached. Please try again shortly")
    }
    downTmdb.getSimilar = async () => {
        throw new ApiError(503, "TMDB rate limit reached. Please try again shortly")
    }

    await assert.rejects(
        () => new TMDBRecommendationProvider({ tmdb: downTmdb }).getBecauseYouWatched(profile),
        (error) => error.statusCode === 503
    )

    const partialTmdb = makeFakeTmdb()
    partialTmdb.getRecommendations = async () => {
        throw new ApiError(502, "Unable to connect to TMDB")
    }
    partialTmdb.getSimilar = async () => ({ results: [makeMovie(601)] })

    const partial = await new TMDBRecommendationProvider({ tmdb: partialTmdb })
        .getBecauseYouWatched(profile)

    assert.equal(partial.candidates.length, 1)
    assert.equal(partial.candidates[0].sources[0].type, "similar")
    assert.equal(partial.candidates[0].sources[0].weight, RECOMMENDATION_SOURCE_WEIGHTS.similar)
})

test("TMDB provider discovers both media types by genre and caps actor credits", async () => {
    const tmdb = makeFakeTmdb()

    tmdb.discoverByGenre = async (mediaType, genreId, page) => {
        tmdb.calls.push(["discover", mediaType, genreId, page])
        return {
            results: mediaType === "tv"
                ? [makeTv(801)]
                : [makeMovie(800, { genreIds: [genreId], genres: [{ id: genreId, name: "Drama" }] })]
        }
    }

    const genreResult = await new TMDBRecommendationProvider({ tmdb })
        .getPreferredGenres(makeProfile({
            topGenres: [{ id: 18, name: "Drama", count: 3 }]
        }))

    assert.deepEqual(tmdb.calls, [
        ["discover", "movie", 18, 1],
        ["discover", "tv", 18, 1]
    ])
    assert.equal(genreResult.candidates.length, 2)
    assert.ok(genreResult.candidates.every((item) => (
        item.sources[0].type === "genre"
        && item.sources[0].weight === RECOMMENDATION_SOURCE_WEIGHTS.genre
        && item.sources[0].genre.id === 18
        && item.seedGenreIds.includes(18)
    )))

    const actorTmdb = makeFakeTmdb()
    const credits = Array.from({ length: 75 }, (_, index) => makeMovie(1000 + index, {
        popularity: index
    }))

    actorTmdb.getActorCredits = async (personId) => {
        actorTmdb.calls.push(["credits", personId])
        return credits
    }

    const actorResult = await new TMDBRecommendationProvider({ tmdb: actorTmdb })
        .getDiscoverActors(makeProfile({
            topActors: [{ id: 7, name: "Jane Star", titleCount: 2 }]
        }))

    assert.equal(actorResult.candidates.length, 60)
    assert.ok(actorResult.candidates.every((item) => (
        item.sources[0].type === "actor"
        && item.sources[0].weight === RECOMMENDATION_SOURCE_WEIGHTS.actor
        && item.sources[0].actor.id === 7
        && item.knownActorIds.includes(7)
    )))
    assert.ok(!actorResult.candidates.some((item) => item.tmdbId === 1000))
    assert.ok(actorResult.candidates.some((item) => item.tmdbId === 1074))
})

test("provider factory resolves tmdb and rejects unsupported providers", () => {
    const provider = getRecommendationProvider("tmdb")

    assert.ok(provider instanceof TMDBRecommendationProvider)
    assert.ok(provider instanceof RecommendationProvider)
    assert.equal(provider.name, "tmdb")
    assert.throws(
        () => getRecommendationProvider("python-ml"),
        (error) => error.statusCode === 500 && /Unsupported recommendation provider/.test(error.message)
    )

    const baseProvider = new RecommendationProvider()

    return assert.rejects(
        () => baseProvider.getRecommended(makeProfile(), {}),
        /must implement getSectionCandidates/
    )
})
