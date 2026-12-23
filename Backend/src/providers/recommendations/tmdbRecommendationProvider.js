import {
    discoverMovies,
    discoverTv,
    getActorMediaCredits,
    getMovieRecommendations,
    getMovieSimilar,
    getMoviesByCategory,
    getTvByCategory,
    getTvRecommendations,
    getTvSimilar
} from "../../services/tmdb.service.js"
import {
    computeCandidateSimilarity,
    getRecommendationTitleKey,
    mergeRecommendationCandidates,
    sanitizeRecommendationCandidate
} from "../../utils/recommendationItems.js"
import {
    RECOMMENDATION_SECTION_IDS,
    RecommendationProvider
} from "./recommendation.provider.js"

export const RECOMMENDATION_SOURCE_WEIGHTS = Object.freeze({
    recommendation: 0.92,
    similar: 0.78,
    actor: 0.72,
    genre: 0.55,
    fallback: 0
})

const REQUEST_PAGE = 1
const MAX_SEEDS = 3
const RECOMMENDED_SEEDS = Object.freeze({
    diary: 2,
    favourites: 2,
    genres: 1,
    actors: 1
})
const DYNAMIC_MIN_RATING = 5.5
const ACTOR_CREDITS_LIMIT = 60
const TRENDING_SOURCES = ["movie", "tv"]

const defaultTmdbClient = {
    getRecommendations: (mediaType, tmdbId, page) => (
        mediaType === "tv"
            ? getTvRecommendations(tmdbId, page)
            : getMovieRecommendations(tmdbId, page)
    ),
    getSimilar: (mediaType, tmdbId, page) => (
        mediaType === "tv"
            ? getTvSimilar(tmdbId, page)
            : getMovieSimilar(tmdbId, page)
    ),
    getActorCredits: (personId) => getActorMediaCredits(personId),
    discoverByGenre: (mediaType, genreId, page) => (
        mediaType === "tv"
            ? discoverTv({
                genreId,
                sortBy: "popularity",
                minRating: DYNAMIC_MIN_RATING,
                page
            })
            : discoverMovies({
                genreId,
                sortBy: "popularity",
                minRating: DYNAMIC_MIN_RATING,
                page
            })
    ),
    getTrending: (mediaType) => (
        mediaType === "tv"
            ? getTvByCategory("trending", REQUEST_PAGE, "week")
            : getMoviesByCategory("trending", REQUEST_PAGE)
    )
}

const isNotFoundError = (error) => (
    error?.statusCode === 404 || error?.status === 404
)

const takeSeeds = (seeds, limit) => (
    (Array.isArray(seeds) ? seeds : [])
        .filter((seed) => seed && Number.isSafeInteger(Number(seed.tmdbId ?? seed.id)))
        .slice(0, limit)
)

const toSeedRef = (seed) => ({
    tmdbId: Number(seed.tmdbId ?? seed.id),
    mediaType: seed.mediaType === "tv" ? "tv" : "movie",
    title: String(seed.title || seed.name || "Untitled").slice(0, 300)
})

const toSeedGenreIds = (seed) => (
    (Array.isArray(seed.genres) ? seed.genres : [])
        .map((genre) => Number(genre?.id))
        .filter((id) => Number.isSafeInteger(id) && id > 0)
)

const toGenreRef = (genre) => ({
    id: Number(genre.id),
    name: String(genre.name || `Genre ${genre.id}`).slice(0, 100)
})

const toActorRef = (actor) => ({
    id: Number(actor.id),
    name: String(actor.name || `Actor ${actor.id}`).slice(0, 150)
})

const mediaToCandidateInput = (media = {}) => ({
    tmdbId: media.id ?? media.tmdbId,
    mediaType: media.mediaType ?? media.type,
    title: media.title ?? media.name,
    overview: media.overview ?? media.description,
    posterPath: media.poster?.path ?? media.posterPath ?? null,
    backdropPath: media.backdrop?.path ?? media.backdropPath ?? null,
    releaseDate: media.releaseDate ?? media.first_air_date ?? null,
    firstAirDate: media.firstAirDate ?? media.first_air_date ?? null,
    genreIds: media.genreIds ?? media.genre_ids,
    genres: media.genres,
    voteAverage: media.rating ?? media.voteAverage ?? media.vote_average,
    voteCount: media.voteCount ?? media.vote_count,
    popularity: media.popularity,
    numberOfSeasons: media.numberOfSeasons ?? media.number_of_seasons,
    numberOfEpisodes: media.numberOfEpisodes ?? media.number_of_episodes,
    originalLanguage: media.originalLanguage ?? media.original_language,
    adult: Boolean(media.adult)
})

const addCandidate = (
    targetMap,
    media,
    {
        source,
        seedGenreIds = [],
        actor = null,
        genre = null
    } = {}
) => {
    if (!media || media.adult) return

    const incoming = sanitizeRecommendationCandidate({
        ...mediaToCandidateInput(media),
        sources: [source],
        seedGenreIds,
        knownActorIds: actor ? [actor.id] : [],
        sourceActors: actor ? [actor] : [],
        sourceGenres: genre ? [genre] : []
    })

    if (!incoming || incoming.adult) return

    const key = getRecommendationTitleKey(incoming.mediaType, incoming.tmdbId)
    const existing = targetMap.get(key)

    if (existing) {
        targetMap.set(key, mergeRecommendationCandidates(existing, incoming))
        return
    }

    incoming.similarity = computeCandidateSimilarity(incoming)
    targetMap.set(key, incoming)
}

const appendResults = (targetMap, results, options) => {
    ;(Array.isArray(results) ? results : []).forEach((media) => {
        addCandidate(targetMap, media, options)
    })
}

const runTasks = async (tasks) => {
    const settled = await Promise.allSettled(
        tasks.map((task) => Promise.resolve().then(() => task.run()))
    )
    let fulfilled = 0
    let firstError = null

    settled.forEach((result, index) => {
        if (result.status === "fulfilled") {
            fulfilled += 1
            tasks[index].apply(result.value)
            return
        }

        if (!isNotFoundError(result.reason) && !firstError) {
            firstError = result.reason
        }
    })

    return {
        fulfilled,
        firstError
    }
}

const buildSeedTasks = (tmdb, seeds, targetMap) => {
    const tasks = []

    seeds.forEach((seed) => {
        const mediaType = seed.mediaType === "tv" ? "tv" : "movie"
        const tmdbId = Number(seed.tmdbId)
        const seedRef = toSeedRef(seed)
        const seedGenreIds = toSeedGenreIds(seed)

        tasks.push({
            run: () => tmdb.getRecommendations(mediaType, tmdbId, REQUEST_PAGE),
            apply: (payload) => appendResults(targetMap, payload?.results, {
                source: {
                    type: "recommendation",
                    weight: RECOMMENDATION_SOURCE_WEIGHTS.recommendation,
                    seed: seedRef
                },
                seedGenreIds
            })
        })

        tasks.push({
            run: () => tmdb.getSimilar(mediaType, tmdbId, REQUEST_PAGE),
            apply: (payload) => appendResults(targetMap, payload?.results, {
                source: {
                    type: "similar",
                    weight: RECOMMENDATION_SOURCE_WEIGHTS.similar,
                    seed: seedRef
                },
                seedGenreIds
            })
        })
    })

    return tasks
}

const buildGenreTasks = (tmdb, genres, targetMap) => {
    const tasks = []

    genres.forEach((genre) => {
        const genreRef = toGenreRef(genre)
        const seedGenreIds = [genreRef.id]

        ;["movie", "tv"].forEach((mediaType) => {
            tasks.push({
                run: () => tmdb.discoverByGenre(
                    mediaType,
                    genreRef.id,
                    REQUEST_PAGE
                ),
                apply: (payload) => appendResults(targetMap, payload?.results, {
                    source: {
                        type: "genre",
                        weight: RECOMMENDATION_SOURCE_WEIGHTS.genre,
                        genre: genreRef
                    },
                    seedGenreIds,
                    genre: genreRef
                })
            })
        })
    })

    return tasks
}

const buildActorTasks = (tmdb, actors, targetMap) => {
    const tasks = []

    actors.forEach((actor) => {
        const actorRef = toActorRef(actor)

        tasks.push({
            run: () => tmdb.getActorCredits(actorRef.id),
            apply: (credits) => {
                const sorted = (Array.isArray(credits) ? credits : [])
                    .filter(Boolean)
                    .sort((a, b) => (
                        (Number(b.popularity) || 0) - (Number(a.popularity) || 0)
                    ))
                    .slice(0, ACTOR_CREDITS_LIMIT)

                sorted.forEach((media) => {
                    addCandidate(targetMap, media, {
                        source: {
                            type: "actor",
                            weight: RECOMMENDATION_SOURCE_WEIGHTS.actor,
                            actor: actorRef
                        },
                        actor: actorRef
                    })
                })
            }
        })
    })

    return tasks
}

const toCandidateResult = (targetMap, {
    fallback = false,
    reason = null,
    personalized = true
} = {}) => ({
    candidates: Array.from(targetMap.values()),
    fallback,
    reason: targetMap.size > 0 ? reason : (reason || "no-matches"),
    personalized
})

export class TMDBRecommendationProvider extends RecommendationProvider {
    constructor({ tmdb = defaultTmdbClient, name = "tmdb" } = {}) {
        super({ name })
        this.tmdb = tmdb
    }

    async getTrendingFallback(reason) {
        const targetMap = new Map()
        const tasks = TRENDING_SOURCES.map((mediaType) => ({
            run: () => this.tmdb.getTrending(mediaType),
            apply: (payload) => appendResults(targetMap, payload?.results, {
                source: {
                    type: "fallback",
                    weight: RECOMMENDATION_SOURCE_WEIGHTS.fallback
                }
            })
        }))
        const { fulfilled, firstError } = await runTasks(tasks)

        if (fulfilled === 0 && firstError) {
            throw firstError
        }

        return toCandidateResult(targetMap, {
            fallback: true,
            reason,
            personalized: false
        })
    }

    async getRecommended(profile) {
        const targetMap = new Map()
        const tasks = [
            ...buildSeedTasks(
                this.tmdb,
                takeSeeds(profile?.diaryTitles, RECOMMENDED_SEEDS.diary),
                targetMap
            ),
            ...buildSeedTasks(
                this.tmdb,
                takeSeeds(profile?.favourites, RECOMMENDED_SEEDS.favourites),
                targetMap
            ),
            ...buildGenreTasks(
                this.tmdb,
                takeSeeds(profile?.topGenres, RECOMMENDED_SEEDS.genres),
                targetMap
            ),
            ...buildActorTasks(
                this.tmdb,
                takeSeeds(profile?.topActors, RECOMMENDED_SEEDS.actors),
                targetMap
            )
        ]

        if (tasks.length === 0) {
            return this.getTrendingFallback("no-activity")
        }

        const { fulfilled, firstError } = await runTasks(tasks)

        if (fulfilled === 0 && firstError) {
            throw firstError
        }

        if (targetMap.size > 0) {
            return toCandidateResult(targetMap)
        }

        return this.getTrendingFallback("no-matches")
    }

    async getBecauseYouWatched(profile) {
        const seeds = takeSeeds(profile?.diaryTitles, MAX_SEEDS)
        const targetMap = new Map()

        if (seeds.length === 0) {
            return {
                candidates: [],
                fallback: false,
                reason: "no-diary",
                personalized: false
            }
        }

        const { fulfilled, firstError } = await runTasks(
            buildSeedTasks(this.tmdb, seeds, targetMap)
        )

        if (fulfilled === 0 && firstError) {
            throw firstError
        }

        return toCandidateResult(targetMap)
    }

    async getSimilarToFavourites(profile) {
        const seeds = takeSeeds(profile?.favourites, MAX_SEEDS)
        const targetMap = new Map()

        if (seeds.length === 0) {
            return {
                candidates: [],
                fallback: false,
                reason: "no-favourites",
                personalized: false
            }
        }

        const { fulfilled, firstError } = await runTasks(
            buildSeedTasks(this.tmdb, seeds, targetMap)
        )

        if (fulfilled === 0 && firstError) {
            throw firstError
        }

        return toCandidateResult(targetMap)
    }

    async getPreferredGenres(profile) {
        const genres = takeSeeds(profile?.topGenres, MAX_SEEDS)

        if (genres.length === 0) {
            return this.getTrendingFallback("no-genres")
        }

        const targetMap = new Map()
        const { fulfilled, firstError } = await runTasks(
            buildGenreTasks(this.tmdb, genres, targetMap)
        )

        if (fulfilled === 0 && firstError) {
            throw firstError
        }

        if (targetMap.size > 0) {
            return toCandidateResult(targetMap)
        }

        return this.getTrendingFallback("no-matches")
    }

    async getDiscoverActors(profile) {
        const actors = takeSeeds(profile?.topActors, MAX_SEEDS)
        const targetMap = new Map()

        if (actors.length === 0) {
            return {
                candidates: [],
                fallback: false,
                reason: "no-actors",
                personalized: false
            }
        }

        const { fulfilled, firstError } = await runTasks(
            buildActorTasks(this.tmdb, actors, targetMap)
        )

        if (fulfilled === 0 && firstError) {
            throw firstError
        }

        return toCandidateResult(targetMap)
    }
}

export { RECOMMENDATION_SECTION_IDS }
