import test from "node:test"
import assert from "node:assert/strict"
import {
    RECOMMENDATION_SECTIONS,
    RECOMMENDATION_SECTION_PAGE_SIZE,
    buildRecommendationQuery,
    createEmptyRecommendationPagination,
    getRecommendationEmptyState,
    getRecommendationErrorMessage,
    getRecommendationFallbackNote,
    getRecommendationItemKey,
    getRecommendationMediaType,
    getRecommendationSectionConfig,
    getRecommendationsIntro,
    isCanceledRequest,
    isUnauthorizedError,
    mergeRecommendationItems,
    normalizeRecommendationItem,
    normalizeRecommendationMeta,
    normalizeRecommendationPagination,
    normalizeRecommendationResponse
} from "../src/utils/recommendations.js"

const movieItem = {
    tmdbId: 550,
    mediaType: "movie",
    title: "Fight Club",
    overview: "A ticking-time-bomb insomniac.",
    posterPath: "/poster.jpg",
    backdropPath: "/backdrop.jpg",
    releaseDate: "1999-10-15",
    firstAirDate: null,
    genreIds: [18],
    genres: [{ id: 18, name: "Drama" }],
    voteAverage: 8.4,
    popularity: 80,
    recommendationReason: "Because you watched Seed Movie",
    recommendationScore: 87.34,
    id: 550,
    type: "movie",
    description: "A ticking-time-bomb insomniac.",
    poster: { path: "/poster.jpg", url: "https://images.test/poster.jpg" },
    posterUrl: "https://images.test/poster.jpg",
    backdrop: { path: "/backdrop.jpg", url: "https://images.test/backdrop.jpg" },
    backdropUrl: "https://images.test/backdrop.jpg",
    year: 1999,
    rating: 8.4,
    genre: ["Drama"],
    voteCount: 25000
}

const tvItem = {
    tmdbId: 1396,
    mediaType: "tv",
    title: "Breaking Bad",
    overview: "A chemistry teacher.",
    posterPath: "/tv-poster.jpg",
    backdropPath: "/tv-backdrop.jpg",
    releaseDate: "2008-01-20",
    firstAirDate: "2008-01-20",
    genreIds: [18, 80],
    genres: [{ id: 18, name: "Drama" }, { id: 80, name: "Crime" }],
    voteAverage: 8.9,
    popularity: 120,
    recommendationReason: "More like your favourite Seed Show",
    recommendationScore: 91.2,
    id: 1396,
    type: "tv",
    description: "A chemistry teacher.",
    poster: { path: "/tv-poster.jpg", url: "https://images.test/tv-poster.jpg" },
    posterUrl: "https://images.test/tv-poster.jpg",
    backdrop: { path: "/tv-backdrop.jpg", url: "https://images.test/tv-backdrop.jpg" },
    backdropUrl: "https://images.test/tv-backdrop.jpg",
    year: 2008,
    rating: 8.9,
    genre: ["Drama", "Crime"],
    voteCount: 14000,
    name: "Breaking Bad",
    numberOfSeasons: 5,
    seasonCount: 5
}

const buildEnvelope = (overrides = {}) => ({
    statuscode: 200,
    success: true,
    message: "Recommendations fetched successfully",
    data: {
        section: "because-you-watched",
        title: "Because You Watched",
        subtitle: "Movies and TV shows connected to titles you logged in your diary.",
        message: "Ranked by how closely each title connects to your diary.",
        items: [movieItem, tvItem],
        pagination: {
            page: 1,
            limit: 12,
            totalItems: 2,
            totalPages: 1,
            hasMore: false,
            hasNextPage: false,
            hasPreviousPage: false
        },
        filters: { page: 1, limit: 12, mediaType: "all" },
        meta: {
            section: "because-you-watched",
            provider: "tmdb",
            personalized: true,
            fallback: false,
            fallbackUsed: false,
            reason: null,
            emptyReason: null,
            rankingMethod: "weighted-transparent-signals",
            rankingWeights: { similarity: 0.32, genreMatch: 0.24 },
            totalCandidates: 2,
            activity: {
                diaryTitles: 2,
                favourites: 1,
                watchedTitles: 3,
                watchHistoryEntries: 4,
                hasDiary: true,
                hasFavourites: true,
                hasWatchHistory: true
            }
        },
        ...overrides
    }
})

test("defines the five recommendation sections and their API endpoints", () => {
    assert.deepEqual(
        RECOMMENDATION_SECTIONS.map((section) => section.id),
        ["recommended", "because-you-watched", "favourites", "genres", "actors"]
    )
    assert.deepEqual(
        RECOMMENDATION_SECTIONS.map((section) => section.endpoint),
        [
            "/api/recommendations",
            "/api/recommendations/because-you-watched",
            "/api/recommendations/favourites",
            "/api/recommendations/genres",
            "/api/recommendations/actors"
        ]
    )
    assert.deepEqual(
        RECOMMENDATION_SECTIONS.map((section) => section.title),
        [
            "Recommended for You",
            "Because You Watched",
            "Similar to Your Favourites",
            "Your Preferred Genres",
            "Discover New Actors"
        ]
    )
    assert.equal(getRecommendationSectionConfig("actors").accent, "sky")
    assert.equal(getRecommendationSectionConfig("unknown").id, "recommended")
})

test("builds safe recommendation query parameters", () => {
    assert.deepEqual(buildRecommendationQuery(), {
        page: 1,
        limit: RECOMMENDATION_SECTION_PAGE_SIZE
    })
    assert.deepEqual(
        buildRecommendationQuery({ page: "2", limit: "10", mediaType: "tv" }),
        { page: 2, limit: 10, mediaType: "tv" }
    )
    assert.deepEqual(
        buildRecommendationQuery({ page: 0, limit: 500, mediaType: "all" }),
        { page: 1, limit: 50 }
    )
    assert.deepEqual(
        buildRecommendationQuery({ page: "nope", limit: -3, mediaType: "other" }),
        { page: 1, limit: RECOMMENDATION_SECTION_PAGE_SIZE }
    )
})

test("normalizes a recommendation response envelope and preserves item compatibility fields", () => {
    const result = normalizeRecommendationResponse(
        { data: buildEnvelope() },
        "because-you-watched"
    )

    assert.equal(result.section, "because-you-watched")
    assert.equal(result.title, "Because You Watched")
    assert.equal(result.items.length, 2)
    assert.equal(result.pagination.totalItems, 2)
    assert.equal(result.pagination.hasMore, false)
    assert.equal(result.meta.personalized, true)
    assert.equal(result.meta.provider, "tmdb")
    assert.equal(result.meta.activity.diaryTitles, 2)
    assert.equal(result.meta.activity.watchedTitles, 3)

    const movie = result.items[0]
    assert.equal(movie.id, 550)
    assert.equal(movie.mediaType, "movie")
    assert.equal(movie.poster.url, "https://images.test/poster.jpg")
    assert.equal(movie.rating, 8.4)
    assert.deepEqual(movie.genre, ["Drama"])
    assert.equal(movie.recommendationReason, "Because you watched Seed Movie")
    assert.equal(movie.recommendationScore, 87.3)

    const tv = result.items[1]
    assert.equal(tv.mediaType, "tv")
    assert.equal(tv.type, "tv")
    assert.equal(tv.name, "Breaking Bad")
    assert.equal(tv.numberOfSeasons, 5)
    assert.equal(tv.seasonCount, 5)
    assert.equal(tv.firstAirDate, "2008-01-20")
})

test("normalizes bare payloads and deduplicates titles by media type and id", () => {
    const payload = buildEnvelope().data
    const duplicate = {
        ...movieItem,
        title: "Fight Club (updated)",
        recommendationScore: 92.5
    }
    const result = normalizeRecommendationResponse(
        { data: { data: { ...payload, items: [movieItem, duplicate, { tmdbId: "bad" }] } } },
        "favourites"
    )

    assert.equal(result.items.length, 1)
    assert.equal(result.items[0].title, "Fight Club (updated)")
    assert.equal(result.items[0].recommendationScore, 92.5)
})

test("normalizes malformed items and response metadata to safe fallbacks", () => {
    assert.equal(normalizeRecommendationItem(null), null)
    assert.equal(normalizeRecommendationItem({ id: -1 }), null)
    assert.equal(normalizeRecommendationItem({ title: "No id" }), null)
    assert.equal(getRecommendationMediaType({ mediaType: "tv" }), "tv")
    assert.equal(getRecommendationMediaType({ type: "movie" }), "movie")
    assert.equal(getRecommendationMediaType(null), "movie")
    assert.equal(getRecommendationItemKey({ tmdbId: 10, mediaType: "tv" }), "tv:10")
    assert.equal(getRecommendationItemKey({ id: "not-an-id" }), "")

    const normalized = normalizeRecommendationItem({
        id: 42,
        title: "  ",
        name: "Show name",
        type: "tv",
        genre: ["Drama", "", null],
        releaseDate: "2022-03-04",
        rating: "7.567"
    })

    assert.equal(normalized.id, 42)
    assert.equal(normalized.title, "Show name")
    assert.equal(normalized.mediaType, "tv")
    assert.equal(normalized.year, 2022)
    assert.equal(normalized.rating, 7.6)
    assert.deepEqual(normalized.genre, ["Drama"])
    assert.equal(normalized.poster, null)
    assert.equal(normalized.recommendationReason, "Picked from your CineScope activity")

    const result = normalizeRecommendationResponse(
        { data: { success: true, data: { items: "not-an-array" } } },
        "genres"
    )

    assert.equal(result.section, "genres")
    assert.equal(result.title, "Your Preferred Genres")
    assert.deepEqual(result.items, [])
    assert.equal(result.pagination.page, 1)
    assert.equal(result.pagination.totalItems, 0)
    assert.equal(result.meta.fallback, false)
    assert.equal(result.meta.activity.diaryTitles, 0)
    assert.equal(normalizeRecommendationResponse(null).items.length, 0)

    const meta = normalizeRecommendationMeta({
        fallbackUsed: true,
        reason: "no-activity",
        activity: { diaryTitles: -2, favourites: "4", watchedTitles: 0 }
    })
    assert.equal(meta.fallback, true)
    assert.equal(meta.reason, "no-activity")
    assert.equal(meta.activity.favourites, 4)
    assert.equal(meta.activity.hasFavourites, true)
    assert.equal(meta.activity.diaryTitles, 0)
})

test("merges pages without duplicating titles and keeps existing order", () => {
    const merged = mergeRecommendationItems(
        [movieItem, tvItem],
        [
            { ...movieItem, recommendationScore: 70 },
            { ...movieItem, tmdbId: 551, title: "Another movie" }
        ]
    )

    assert.deepEqual(
        merged.map((item) => getRecommendationItemKey(item)),
        ["movie:550", "tv:1396", "movie:551"]
    )
    assert.equal(merged[0].recommendationScore, 70)
    assert.deepEqual(mergeRecommendationItems(null, null), [])
})

test("normalizes pagination and fills totals from item counts", () => {
    assert.deepEqual(createEmptyRecommendationPagination(12), {
        page: 1,
        limit: 12,
        totalItems: 0,
        totalPages: 0,
        hasMore: false,
        hasNextPage: false,
        hasPreviousPage: false
    })

    assert.deepEqual(
        normalizeRecommendationPagination(
            { page: 2, limit: 12, totalItems: 30 },
            { itemCount: 0 }
        ),
        {
            page: 2,
            limit: 12,
            totalItems: 30,
            totalPages: 3,
            hasMore: true,
            hasNextPage: true,
            hasPreviousPage: true
        }
    )

    const fallback = normalizeRecommendationPagination(null, {
        itemCount: 5,
        fallbackLimit: 12
    })
    assert.equal(fallback.totalItems, 5)
    assert.equal(fallback.totalPages, 1)
    assert.equal(fallback.hasMore, false)
    assert.equal(fallback.hasPreviousPage, false)
})

test("formats API and network errors with auth and cancellation helpers", () => {
    assert.equal(
        getRecommendationErrorMessage({ response: { status: 401 } }),
        "Your session has expired. Sign in again to see your recommendations."
    )
    assert.equal(
        getRecommendationErrorMessage({
            response: { status: 502, data: { message: "TMDB unavailable" } }
        }),
        "TMDB unavailable"
    )
    assert.equal(
        getRecommendationErrorMessage({ response: { status: 429 } }),
        "You're refreshing picks too quickly. Please wait a moment and try again."
    )
    assert.equal(
        getRecommendationErrorMessage({}, "Fallback copy"),
        "Fallback copy"
    )
    assert.equal(isCanceledRequest({ code: "ERR_CANCELED" }), true)
    assert.equal(isCanceledRequest({ name: "AbortError" }), true)
    assert.equal(isCanceledRequest(new Error("boom")), false)
    assert.equal(isUnauthorizedError({ response: { status: 401 } }), true)
    assert.equal(isUnauthorizedError({ response: { status: 500 } }), false)
})

test("builds section-specific empty states with valid navigation actions", () => {
    const diaryEmpty = getRecommendationEmptyState("because-you-watched", {
        message: "Add a title to your diary first.",
        meta: { emptyReason: "no-diary" }
    })
    assert.equal(diaryEmpty.title, "Log your first watch")
    assert.equal(diaryEmpty.description, "Add a title to your diary first.")
    assert.equal(diaryEmpty.actions[0].to, "/diary")

    const favouritesEmpty = getRecommendationEmptyState("favourites", {
        meta: { emptyReason: "no-favourites" }
    })
    assert.equal(favouritesEmpty.title, "Save a few favourites first")
    assert.ok(favouritesEmpty.actions.some((action) => action.to === "/movies"))

    const actorEmpty = getRecommendationEmptyState("actors", {
        meta: { reason: "no-actors" }
    })
    assert.equal(actorEmpty.title, "Discover actors through your titles")
    assert.equal(actorEmpty.actions[0].to, "/diary")

    const recommendedEmpty = getRecommendationEmptyState("recommended", {
        meta: { reason: "no-activity", emptyReason: "no-activity" }
    })
    assert.equal(recommendedEmpty.title, "Start building your taste profile")

    for (const section of RECOMMENDATION_SECTIONS) {
        const state = getRecommendationEmptyState(section.id, {
            meta: { emptyReason: "no-matches" }
        })

        assert.ok(state.title.length > 0)
        assert.ok(state.description.length > 0)
        assert.ok(state.actions.length > 0)
        assert.ok(state.actions.every((action) => action.to.startsWith("/")))
    }
})

test("builds fallback notes and a personalized intro from activity", () => {
    assert.equal(getRecommendationFallbackNote(null, "hello"), "")
    assert.equal(
        getRecommendationFallbackNote({ fallback: true }, "Trending starter picks."),
        "Trending starter picks."
    )
    assert.ok(
        getRecommendationFallbackNote({ fallbackUsed: true }, "")
            .includes("Starter picks")
    )

    const emptyIntro = getRecommendationsIntro(null)
    assert.match(emptyIntro, /Start with your diary or favourites/)

    assert.equal(
        getRecommendationsIntro({
            diaryTitles: 1,
            favourites: 2,
            watchedTitles: 3
        }),
        "Shaped by your 1 diary title, 2 favourites and 3 watched titles — ranked with transparent taste signals, not guesswork."
    )
    assert.equal(
        getRecommendationsIntro({ diaryTitles: 0, favourites: 0, watchedTitles: 1 }),
        "Shaped by your 1 watched title — ranked with transparent taste signals, not guesswork."
    )
})
