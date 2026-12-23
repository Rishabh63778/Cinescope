import { buildTmdbImageUrl } from "../services/tmdb.service.js"

const MAX_TITLE_LENGTH = 300
const MAX_OVERVIEW_LENGTH = 4000
const MAX_NAME_LENGTH = 150
const MAX_GENRE_NAME_LENGTH = 100
const MAX_SOURCE_LENGTH = 50

export const getRecommendationTitleKey = (mediaType, tmdbId) => (
    `${mediaType === "tv" ? "tv" : "movie"}:${Number(tmdbId)}`
)

export const normalizeRecommendationMediaType = (value) => (
    value === "tv" ? "tv" : "movie"
)

const clamp = (value, min = 0, max = 1) => (
    Math.min(max, Math.max(min, value))
)

const toSafeInteger = (value) => {
    const numeric = Number(value)

    return Number.isSafeInteger(numeric) && numeric > 0 ? numeric : null
}

const normalizeIntegerList = (values) => {
    const seen = new Set()
    const result = []

    ;(Array.isArray(values) ? values : []).forEach((value) => {
        const numeric = toSafeInteger(value)

        if (!numeric || seen.has(numeric)) return

        seen.add(numeric)
        result.push(numeric)
    })

    return result
}

const normalizeDateString = (value) => {
    if (typeof value !== "string") return null

    const trimmed = value.trim()

    return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null
}

export const sanitizeRecommendationImagePath = (value) => {
    if (typeof value !== "string") return null

    const trimmed = value.trim()

    if (
        !trimmed
        || trimmed.length > 255
        || !trimmed.startsWith("/")
        || trimmed.startsWith("//")
    ) {
        return null
    }

    return trimmed
}

const normalizeText = (value, maxLength) => {
    if (typeof value !== "string") return ""

    return value.trim().slice(0, maxLength)
}

const sanitizeGenreEntries = (rawGenres) => {
    const seen = new Set()
    const genres = []

    ;(Array.isArray(rawGenres) ? rawGenres : []).forEach((genre) => {
        const id = toSafeInteger(genre?.id)
        const name = normalizeText(genre?.name, MAX_GENRE_NAME_LENGTH)

        if (!id || !name || seen.has(id)) return

        seen.add(id)
        genres.push({ id, name })
    })

    return genres
}

const sanitizeNamedIds = (rawItems) => {
    const seen = new Set()
    const items = []

    ;(Array.isArray(rawItems) ? rawItems : []).forEach((item) => {
        const id = toSafeInteger(item?.id)
        const name = normalizeText(item?.name, MAX_NAME_LENGTH)

        if (!id || !name || seen.has(id)) return

        seen.add(id)
        items.push({ id, name })
    })

    return items
}

const sanitizeSeedRef = (seed) => {
    if (!seed) return null

    const tmdbId = toSafeInteger(seed.tmdbId ?? seed.id)
    const title = normalizeText(seed.title ?? seed.name, MAX_TITLE_LENGTH)

    if (!tmdbId || !title) return null

    return {
        tmdbId,
        mediaType: normalizeRecommendationMediaType(seed.mediaType ?? seed.type),
        title
    }
}

const sanitizeSource = (source) => {
    if (!source || typeof source !== "object") return null

    const type = normalizeText(source.type, MAX_SOURCE_LENGTH) || "unspecified"
    const weight = Number.isFinite(Number(source.weight))
        ? clamp(Number(source.weight))
        : 0
    const sanitized = {
        type,
        weight
    }
    const seed = sanitizeSeedRef(source.seed)

    if (seed) sanitized.seed = seed

    const actorId = toSafeInteger(source.actor?.id)
    const actorName = normalizeText(source.actor?.name, MAX_NAME_LENGTH)

    if (actorId && actorName) {
        sanitized.actor = { id: actorId, name: actorName }
    }

    const genreId = toSafeInteger(source.genre?.id)
    const genreName = normalizeText(source.genre?.name, MAX_GENRE_NAME_LENGTH)

    if (genreId && genreName) {
        sanitized.genre = { id: genreId, name: genreName }
    }

    return sanitized
}

const sanitizeSources = (rawSources) => {
    const seen = new Set()
    const sources = []

    ;(Array.isArray(rawSources) ? rawSources : []).forEach((raw) => {
        const source = sanitizeSource(raw)

        if (!source) return

        const key = [
            source.type,
            source.seed
                ? `${source.seed.mediaType}:${source.seed.tmdbId}`
                : "",
            source.actor ? String(source.actor.id) : "",
            source.genre ? String(source.genre.id) : ""
        ].join("|")

        if (seen.has(key)) return

        seen.add(key)
        sources.push(source)
    })

    return sources
}

export const sanitizeRecommendationCandidate = (raw = {}) => {
    if (!raw || typeof raw !== "object") return null

    const tmdbId = toSafeInteger(raw.tmdbId ?? raw.id ?? raw.movieId ?? raw.mediaId)

    if (!tmdbId) return null

    const mediaType = normalizeRecommendationMediaType(raw.mediaType ?? raw.type)
    const title = normalizeText(raw.title ?? raw.name, MAX_TITLE_LENGTH) || "Untitled"
    const overview = normalizeText(
        raw.overview ?? raw.description,
        MAX_OVERVIEW_LENGTH
    )
    const posterPath = sanitizeRecommendationImagePath(
        raw.posterPath ?? raw.poster?.path ?? raw.poster_path
    )
    const backdropPath = sanitizeRecommendationImagePath(
        raw.backdropPath ?? raw.backdrop?.path ?? raw.backdrop_path
    )
    const releaseDate = normalizeDateString(
        raw.releaseDate ?? raw.release_date ?? raw.firstAirDate ?? raw.first_air_date
    )
    const firstAirDate = mediaType === "tv"
        ? normalizeDateString(
            raw.firstAirDate ?? raw.first_air_date ?? releaseDate
        )
        : null
    const genres = sanitizeGenreEntries(raw.genres)
    const genreIds = normalizeIntegerList([
        ...(Array.isArray(raw.genreIds) ? raw.genreIds : []),
        ...(Array.isArray(raw.genre_ids) ? raw.genre_ids : []),
        ...genres.map((genre) => genre.id)
    ])
    const voteAverageValue = Number(raw.voteAverage ?? raw.vote_average ?? raw.rating)
    const voteAverage = Number.isFinite(voteAverageValue)
        ? Number(clamp(voteAverageValue, 0, 10).toFixed(1))
        : 0
    const voteCount = Math.max(
        0,
        Math.trunc(Number(raw.voteCount ?? raw.vote_count) || 0)
    )
    const popularityValue = raw.popularity

    return {
        tmdbId,
        mediaType,
        title,
        overview,
        posterPath,
        backdropPath,
        releaseDate,
        firstAirDate,
        genreIds,
        genres,
        voteAverage,
        voteCount,
        popularity: Number.isFinite(Number(popularityValue))
            ? Number(popularityValue)
            : null,
        numberOfSeasons: toSafeInteger(raw.numberOfSeasons ?? raw.number_of_seasons),
        numberOfEpisodes: toSafeInteger(raw.numberOfEpisodes ?? raw.number_of_episodes),
        originalLanguage: normalizeText(raw.originalLanguage, 20) || null,
        adult: Boolean(raw.adult),
        similarity: clamp(Number(raw.similarity) || 0),
        sources: sanitizeSources(raw.sources),
        seedGenreIds: normalizeIntegerList(
            raw.seedGenreIds ?? raw.seed_genre_ids
        ),
        knownActorIds: normalizeIntegerList(
            raw.knownActorIds ?? raw.known_actor_ids
        ),
        sourceActors: sanitizeNamedIds(raw.sourceActors),
        sourceGenres: sanitizeNamedIds(raw.sourceGenres)
    }
}

export const computeCandidateSimilarity = (candidate) => {
    const sources = Array.isArray(candidate?.sources) ? candidate.sources : []
    const weightedSources = sources.filter((source) => source.weight > 0)

    if (weightedSources.length === 0) {
        return Number(clamp(Number(candidate?.similarity) || 0).toFixed(4))
    }

    const keys = new Set(
        weightedSources.map((source) => [
            source.type,
            source.seed
                ? `${source.seed.mediaType}:${source.seed.tmdbId}`
                : "",
            source.actor ? String(source.actor.id) : "",
            source.genre ? String(source.genre.id) : ""
        ].join("|"))
    )
    const maxWeight = Math.max(...weightedSources.map((source) => source.weight))

    return Number(
        clamp(maxWeight + 0.05 * Math.max(0, keys.size - 1)).toFixed(4)
    )
}

const mergeGenres = (left = [], right = []) => {
    const map = new Map()

    ;[...left, ...right].forEach((genre) => {
        if (genre?.id && genre?.name && !map.has(genre.id)) {
            map.set(genre.id, genre)
        }
    })

    return Array.from(map.values())
}

const mergeNamedIds = (left = [], right = []) => {
    const map = new Map()

    ;[...left, ...right].forEach((item) => {
        if (item?.id && item?.name && !map.has(item.id)) {
            map.set(item.id, item)
        }
    })

    return Array.from(map.values())
}

export const mergeRecommendationCandidates = (existing, incoming) => {
    if (!existing) return incoming
    if (!incoming) return existing

    const sources = sanitizeSources([
        ...(existing.sources || []),
        ...(incoming.sources || [])
    ])
    const genreIds = normalizeIntegerList([
        ...(existing.genreIds || []),
        ...(incoming.genreIds || [])
    ])
    const merged = {
        ...existing,
        overview: existing.overview || incoming.overview,
        posterPath: existing.posterPath || incoming.posterPath,
        backdropPath: existing.backdropPath || incoming.backdropPath,
        releaseDate: existing.releaseDate || incoming.releaseDate,
        firstAirDate: existing.firstAirDate || incoming.firstAirDate,
        voteAverage: Math.max(existing.voteAverage || 0, incoming.voteAverage || 0),
        voteCount: Math.max(existing.voteCount || 0, incoming.voteCount || 0),
        popularity: Math.max(existing.popularity ?? 0, incoming.popularity ?? 0) || null,
        numberOfSeasons: existing.numberOfSeasons ?? incoming.numberOfSeasons,
        numberOfEpisodes: existing.numberOfEpisodes ?? incoming.numberOfEpisodes,
        originalLanguage: existing.originalLanguage || incoming.originalLanguage,
        adult: Boolean(existing.adult || incoming.adult),
        genreIds,
        genres: mergeGenres(existing.genres, incoming.genres),
        sources,
        seedGenreIds: normalizeIntegerList([
            ...(existing.seedGenreIds || []),
            ...(incoming.seedGenreIds || [])
        ]),
        knownActorIds: normalizeIntegerList([
            ...(existing.knownActorIds || []),
            ...(incoming.knownActorIds || [])
        ]),
        sourceActors: mergeNamedIds(existing.sourceActors, incoming.sourceActors),
        sourceGenres: mergeNamedIds(existing.sourceGenres, incoming.sourceGenres)
    }

    merged.similarity = computeCandidateSimilarity(merged)

    return merged
}

export const getPrimaryRecommendationSource = (candidate) => {
    const sources = Array.isArray(candidate?.sources) ? candidate.sources : []

    if (sources.length === 0) return "tmdb"

    return [...sources]
        .sort((a, b) => (b.weight || 0) - (a.weight || 0))
        .map((source) => source.type)[0] || "tmdb"
}

export const toRecommendationItem = (
    candidate,
    {
        recommendationReason,
        recommendationScore = 0,
        rankingSignals = {},
        source = null
    } = {}
) => {
    const normalized = sanitizeRecommendationCandidate(candidate)

    if (!normalized) return null

    const posterUrl = buildTmdbImageUrl(normalized.posterPath, "w500")
    const backdropUrl = buildTmdbImageUrl(normalized.backdropPath, "w1280")
    const poster = posterUrl
        ? { path: normalized.posterPath, url: posterUrl }
        : null
    const backdrop = backdropUrl
        ? { path: normalized.backdropPath, url: backdropUrl }
        : null
    const genres = normalized.genres.map((genre) => ({ ...genre }))
    const genre = genres.map((entry) => entry.name)
    const year = normalized.releaseDate
        ? Number(normalized.releaseDate.slice(0, 4)) || null
        : null
    const isTv = normalized.mediaType === "tv"
    const item = {
        tmdbId: normalized.tmdbId,
        mediaType: normalized.mediaType,
        title: normalized.title,
        overview: normalized.overview,
        posterPath: normalized.posterPath,
        backdropPath: normalized.backdropPath,
        releaseDate: normalized.releaseDate,
        firstAirDate: normalized.firstAirDate,
        genreIds: [...normalized.genreIds],
        genres,
        voteAverage: normalized.voteAverage,
        popularity: normalized.popularity,
        recommendationReason: String(recommendationReason || "Picked from your CineScope activity"),
        recommendationScore: Number(Number(recommendationScore || 0).toFixed(1)),
        rankingSignals,
        source: source || getPrimaryRecommendationSource(normalized),
        id: normalized.tmdbId,
        type: normalized.mediaType,
        description: normalized.overview || "No description available.",
        poster,
        backdrop,
        posterUrl,
        backdropUrl,
        year,
        rating: normalized.voteAverage,
        genre,
        voteCount: normalized.voteCount,
        originalLanguage: normalized.originalLanguage,
        adult: normalized.adult
    }

    if (isTv) {
        item.name = normalized.title
        item.numberOfSeasons = normalized.numberOfSeasons
        item.numberOfEpisodes = normalized.numberOfEpisodes
        item.seasonCount = normalized.numberOfSeasons
    }

    return item
}
