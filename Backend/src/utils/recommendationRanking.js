import {
    computeCandidateSimilarity,
    getRecommendationTitleKey
} from "./recommendationItems.js"

export const RECOMMENDATION_RANKING_WEIGHTS = Object.freeze({
    similarity: 0.32,
    genreMatch: 0.24,
    favouriteSimilarity: 0.16,
    watchedSimilarity: 0.16,
    popularity: 0.06,
    voteAverage: 0.06
})

export const RECOMMENDATION_RANKING_METHOD = "weighted-transparent-signals"

const clamp = (value, min = 0, max = 1) => (
    Math.min(max, Math.max(min, value))
)

const round = (value, digits = 4) => {
    const factor = 10 ** digits

    return Math.round(value * factor) / factor
}

const getAffinityMap = (profile, key) => (
    profile?.[key] instanceof Map ? profile[key] : new Map()
)

const getAffinitySet = (profile, key) => (
    profile?.[key] instanceof Set ? profile[key] : new Set()
)

const averageAffinity = (genreIds = [], affinity = new Map()) => {
    if (!Array.isArray(genreIds) || genreIds.length === 0 || affinity.size === 0) {
        return 0
    }

    let total = 0

    genreIds.forEach((genreId) => {
        const weight = Number(affinity.get(genreId)) || 0

        if (weight > 0) total += weight
    })

    return clamp(total / genreIds.length)
}

export const computeGenreMatch = (candidate, profile) => {
    const genreIds = Array.isArray(candidate?.genreIds)
        ? candidate.genreIds
        : []
    const profileScore = averageAffinity(
        genreIds,
        getAffinityMap(profile, "genreAffinity")
    )
    const seedGenreIds = Array.isArray(candidate?.seedGenreIds)
        ? candidate.seedGenreIds
        : []

    if (seedGenreIds.length === 0 || genreIds.length === 0) {
        return profileScore
    }

    const seedAffinity = new Map(
        seedGenreIds.map((genreId) => [genreId, 1])
    )
    const seedScore = averageAffinity(genreIds, seedAffinity)

    return clamp((profileScore * 0.5) + (seedScore * 0.5))
}

const computeActorOverlap = (candidate, profile, actorSetKey) => {
    const actorIds = Array.isArray(candidate?.knownActorIds)
        ? candidate.knownActorIds
        : []
    const preferredActorIds = getAffinitySet(profile, actorSetKey)

    if (actorIds.length === 0 || preferredActorIds.size === 0) return null

    const matches = actorIds.filter((id) => preferredActorIds.has(id)).length

    return clamp(matches / actorIds.length)
}

const computeTasteSimilarity = (
    candidate,
    profile,
    { hasActivityKey, genreAffinityKey, actorSetKey }
) => {
    if (!profile?.[hasActivityKey]) return 0

    const genreScore = averageAffinity(
        Array.isArray(candidate?.genreIds) ? candidate.genreIds : [],
        getAffinityMap(profile, genreAffinityKey)
    )
    const actorScore = computeActorOverlap(candidate, profile, actorSetKey)

    if (actorScore !== null && genreScore > 0) {
        return clamp((genreScore * 0.8) + (actorScore * 0.2))
    }

    if (actorScore !== null) {
        return clamp(actorScore)
    }

    return clamp(genreScore)
}

export const computePopularityScore = (popularity) => {
    const numeric = Number(popularity)

    if (!Number.isFinite(numeric) || numeric <= 0) return 0

    return clamp(Math.log1p(numeric) / Math.log1p(1000))
}

export const computeVoteAverageScore = (voteAverage, voteCount) => {
    const average = clamp(Number(voteAverage) || 0, 0, 10) / 10
    const count = Math.max(0, Number(voteCount) || 0)
    const confidence = count > 0
        ? clamp(Math.log1p(count) / Math.log1p(200))
        : 0

    return clamp(average * confidence)
}

export const rankRecommendationCandidates = (
    candidates = [],
    {
        profile = null,
        weights = RECOMMENDATION_RANKING_WEIGHTS
    } = {}
) => {
    const scored = (Array.isArray(candidates) ? candidates : [])
        .map((candidate) => {
            const similarity = clamp(computeCandidateSimilarity(candidate))
            const genreMatch = computeGenreMatch(candidate, profile)
            const favouriteSimilarity = computeTasteSimilarity(candidate, profile, {
                hasActivityKey: "hasFavourites",
                genreAffinityKey: "favouriteGenreAffinity",
                actorSetKey: "favouriteActorIds"
            })
            const watchedSimilarity = computeTasteSimilarity(candidate, profile, {
                hasActivityKey: "hasWatched",
                genreAffinityKey: "watchedGenreAffinity",
                actorSetKey: "watchedActorIds"
            })
            const popularity = computePopularityScore(candidate.popularity)
            const voteAverage = computeVoteAverageScore(
                candidate.voteAverage,
                candidate.voteCount
            )
            const total = (
                weights.similarity * similarity
                + weights.genreMatch * genreMatch
                + weights.favouriteSimilarity * favouriteSimilarity
                + weights.watchedSimilarity * watchedSimilarity
                + weights.popularity * popularity
                + weights.voteAverage * voteAverage
            )
            const rankingSignals = {
                similarity: round(similarity),
                genreMatch: round(genreMatch),
                favouriteSimilarity: round(favouriteSimilarity),
                watchedSimilarity: round(watchedSimilarity),
                popularity: round(popularity),
                voteAverage: round(voteAverage)
            }

            return {
                total,
                candidate: {
                    ...candidate,
                    similarity,
                    rankingSignals,
                    recommendationScore: round(total * 100, 1)
                }
            }
        })
        .sort((a, b) => {
            if (b.total !== a.total) return b.total - a.total

            const voteDiff = (b.candidate.voteAverage || 0) - (a.candidate.voteAverage || 0)

            if (voteDiff !== 0) return voteDiff

            const popularityDiff = (b.candidate.popularity || 0) - (a.candidate.popularity || 0)

            if (popularityDiff !== 0) return popularityDiff

            const titleDiff = String(a.candidate.title || "")
                .localeCompare(String(b.candidate.title || ""))

            if (titleDiff !== 0) return titleDiff

            const mediaDiff = String(a.candidate.mediaType || "")
                .localeCompare(String(b.candidate.mediaType || ""))

            if (mediaDiff !== 0) return mediaDiff

            return (a.candidate.tmdbId || 0) - (b.candidate.tmdbId || 0)
        })

    return scored.map((entry) => entry.candidate)
}

const truncateTitle = (title, maxLength = 60) => {
    const value = String(title || "Untitled")

    return value.length > maxLength
        ? `${value.slice(0, maxLength - 1).trimEnd()}…`
        : value
}

const getSortedSources = (candidate) => (
    (Array.isArray(candidate?.sources) ? candidate.sources : [])
        .filter(Boolean)
        .sort((a, b) => (b.weight || 0) - (a.weight || 0))
)

const getMatchedGenreNames = (candidate, profile) => {
    const genreIds = Array.isArray(candidate?.genreIds) ? candidate.genreIds : []
    const candidateGenres = Array.isArray(candidate?.genres) ? candidate.genres : []
    const seedGenreIds = new Set(
        Array.isArray(candidate?.seedGenreIds) ? candidate.seedGenreIds : []
    )
    const affinity = getAffinityMap(profile, "genreAffinity")
    const nameById = profile?.genreNameById instanceof Map
        ? profile.genreNameById
        : new Map()
    const candidateNameById = new Map(
        candidateGenres
            .filter((genre) => genre?.id && genre?.name)
            .map((genre) => [genre.id, genre.name])
    )
    const matched = []
    const seen = new Set()

    genreIds.forEach((genreId) => {
        const weight = Number(affinity.get(genreId)) || 0
        const matchesSeed = seedGenreIds.has(genreId)

        if (weight <= 0 && !matchesSeed) return

        const name = candidateNameById.get(genreId) || nameById.get(genreId)

        if (!name || seen.has(name)) return

        seen.add(name)
        matched.push({ name, weight, matchesSeed })
    })

    matched.sort((a, b) => {
        if (a.matchesSeed !== b.matchesSeed) return a.matchesSeed ? -1 : 1
        if (b.weight !== a.weight) return b.weight - a.weight

        return a.name.localeCompare(b.name)
    })

    return matched.slice(0, 2).map((entry) => entry.name)
}

const appendGenreDetail = (base, matchedGenres) => {
    if (!matchedGenres.length) return base

    return `${base} · ${matchedGenres.join(" & ")}`
}

const isFallbackCandidate = (candidate) => {
    const sources = Array.isArray(candidate?.sources) ? candidate.sources : []

    return sources.length === 0
        || sources.every((source) => source.type === "fallback" || !(source.weight > 0))
}

export const buildRecommendationReason = (
    candidate,
    {
        section = "recommended",
        profile = null,
        fallback = false
    } = {}
) => {
    const sortedSources = getSortedSources(candidate)
    const matchedGenres = getMatchedGenreNames(candidate, profile)
    const seedSource = sortedSources.find((source) => source.seed)
    const actorSource = sortedSources.find((source) => source.actor)

    if (fallback || isFallbackCandidate(candidate)) {
        if (section === "genres") {
            return "Popular pick while we learn your favourite genres"
        }

        return "Trending pick to get you started"
    }

    if (section === "actors") {
        if (actorSource?.actor?.name) {
            const actorId = actorSource.actor.id
            const titleCount = Number(profile?.actorTitleCounts?.get(actorId)) || 0
            const actorName = actorSource.actor.name
            const base = titleCount > 1
                ? `More from ${actorName}, who appears in ${titleCount} titles you watched or saved`
                : `Stars ${actorName}, from a title you watched or saved`

            return appendGenreDetail(base, matchedGenres)
        }

        if (matchedGenres.length) {
            return `Features talent from your preferred genres: ${matchedGenres.join(" & ")}`
        }

        return "Featuring actors from titles you watched or saved"
    }

    if (section === "genres") {
        const sourceGenres = sortedSources
            .map((source) => source.genre?.name)
            .filter(Boolean)
            .filter((name, index, list) => list.indexOf(name) === index)
        const genreNames = sourceGenres.length > 0
            ? sourceGenres.slice(0, 2)
            : matchedGenres

        if (genreNames.length > 0) {
            return `Matches your preferred genre${genreNames.length > 1 ? "s" : ""}: ${genreNames.join(" & ")}`
        }

        return "Based on the genres you watch and save"
    }

    if (section === "because-you-watched") {
        if (seedSource?.seed) {
            const title = truncateTitle(seedSource.seed.title)
            const base = seedSource.type === "similar"
                ? `More like ${title}, which you watched`
                : `Because you watched ${title}`

            return appendGenreDetail(base, matchedGenres)
        }

        if (matchedGenres.length) {
            return `Matches the ${matchedGenres.join(" & ")} you have been watching`
        }

        return "Based on titles in your diary"
    }

    if (section === "favourites") {
        if (seedSource?.seed) {
            const title = truncateTitle(seedSource.seed.title)
            const base = seedSource.type === "similar"
                ? `More like your favourite ${title}`
                : `Because you saved ${title} to favourites`

            return appendGenreDetail(base, matchedGenres)
        }

        if (matchedGenres.length) {
            return `Matches your favourite genres: ${matchedGenres.join(" & ")}`
        }

        return "Inspired by titles in your favourites"
    }

    if (seedSource?.seed) {
        const title = truncateTitle(seedSource.seed.title)
        const seedKey = getRecommendationTitleKey(
            seedSource.seed.mediaType,
            seedSource.seed.tmdbId
        )
        const inWatched = Boolean(profile?.watchedKeys?.has(seedKey))
        const inFavourites = Boolean(profile?.favouriteKeys?.has(seedKey))
        let base

        if (inWatched && inFavourites) {
            base = `Because you watched and saved ${title}`
        } else if (inFavourites) {
            base = `Because you saved ${title}`
        } else if (seedSource.type === "similar") {
            base = `More like ${title}, which you watched`
        } else {
            base = `Because you watched ${title}`
        }

        return appendGenreDetail(base, matchedGenres)
    }

    if (actorSource?.actor?.name) {
        return appendGenreDetail(
            `Features ${actorSource.actor.name}, one of your favourite actors`,
            matchedGenres
        )
    }

    if (matchedGenres.length) {
        return `Matches your preferred genres: ${matchedGenres.join(" & ")}`
    }

    return "Picked for your taste profile"
}
