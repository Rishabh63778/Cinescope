import ApiError from "../utils/apierror.js"
import {
    getPrimaryRecommendationSource,
    getRecommendationTitleKey,
    mergeRecommendationCandidates,
    sanitizeRecommendationCandidate,
    toRecommendationItem
} from "../utils/recommendationItems.js"
import {
    buildRecommendationReason,
    rankRecommendationCandidates,
    RECOMMENDATION_RANKING_METHOD,
    RECOMMENDATION_RANKING_WEIGHTS
} from "../utils/recommendationRanking.js"
import { buildRecommendationProfile } from "./recommendationProfile.service.js"
import {
    getCachedSection,
    getOrLoadRecommendationProfile,
    getRecommendationCacheVersion,
    setCachedSection
} from "./recommendationCache.service.js"
import { getRecommendationProvider } from "../providers/recommendations/index.js"

export const RECOMMENDATION_SECTION_CONFIG = Object.freeze({
    recommended: Object.freeze({
        title: "Recommended for You",
        subtitle: "A personalized mix of movies and TV shows ranked from your diary, favourites and watch activity.",
        method: "getRecommended",
        successMessage: "Personalized picks ranked from your diary, favourites and watch activity."
    }),
    "because-you-watched": Object.freeze({
        title: "Because You Watched",
        subtitle: "Movies and TV shows connected to titles you logged in your diary.",
        method: "getBecauseYouWatched",
        successMessage: "Ranked by how closely each title connects to your diary."
    }),
    favourites: Object.freeze({
        title: "Similar to Your Favourites",
        subtitle: "Fresh picks inspired by the movies and TV shows you saved.",
        method: "getSimilarToFavourites",
        successMessage: "Inspired by the titles you saved to favourites."
    }),
    genres: Object.freeze({
        title: "Your Preferred Genres",
        subtitle: "Popular, well-rated titles from the genres you watch and save most.",
        method: "getPreferredGenres",
        successMessage: "Ranked by your genre preferences and overall quality."
    }),
    actors: Object.freeze({
        title: "Discover New Actors",
        subtitle: "More work from actors featured in titles you watched or saved.",
        method: "getDiscoverActors",
        successMessage: "Featuring actors from titles you watched or saved."
    })
})

const EMPTY_MESSAGES = Object.freeze({
    "no-diary": "Add a movie or TV show to your diary to unlock recommendations based on what you watched.",
    "no-favourites": "Save movies and TV shows to your favourites to see similar picks here.",
    "no-actors": "Log or favourite titles with cast details to discover actors you may enjoy.",
    "no-matches": "We could not find new titles for this section yet. Try adding more activity to your diary, favourites or watch history.",
    "page-out-of-range": "No more recommendations on this page."
})

const FALLBACK_MESSAGES = Object.freeze({
    "no-activity": "Trending picks to get you started. Add titles to your diary and favourites for personalized recommendations.",
    "no-genres": "Popular picks while we learn your favourite genres. Watch or save a few titles to personalize this section.",
    "no-matches": "Trending picks to explore while we look for new matches for your taste."
})

const DEFAULT_SECTION_FALLBACK_MESSAGE = "Trending picks to explore."

const toFavouriteLoadError = (error) => {
    if (error instanceof ApiError) return error

    const statusCode = Number(error?.statusCode || error?.status)

    if (Number.isInteger(statusCode) && statusCode >= 400 && statusCode < 600) {
        return new ApiError(
            statusCode,
            error?.message || "Unable to load favourite titles"
        )
    }

    return new ApiError(
        502,
        "Unable to load favourite titles right now. Please try again shortly."
    )
}

const buildSectionMessage = ({
    config,
    totalItems,
    page,
    totalPages,
    fallback,
    reason
}) => {
    if (totalItems === 0) {
        if (fallback) {
            return FALLBACK_MESSAGES[reason] || DEFAULT_SECTION_FALLBACK_MESSAGE
        }

        return EMPTY_MESSAGES[reason] || EMPTY_MESSAGES["no-matches"]
    }

    if (page > totalPages) {
        return EMPTY_MESSAGES["page-out-of-range"]
    }

    if (fallback) {
        return FALLBACK_MESSAGES[reason] || DEFAULT_SECTION_FALLBACK_MESSAGE
    }

    return config.successMessage
}

export class RecommendationService {
    constructor({
        provider = null,
        profileLoader = buildRecommendationProfile
    } = {}) {
        this.provider = provider
        this.profileLoader = profileLoader
    }

    getProvider() {
        if (!this.provider) {
            this.provider = getRecommendationProvider()
        }

        return this.provider
    }

    async getSection(section, userId, filters = {}) {
        const config = RECOMMENDATION_SECTION_CONFIG[section]

        if (!config) {
            throw new ApiError(400, "Unknown recommendation section")
        }

        const page = Number(filters.page) || 1
        const limit = Number(filters.limit) || 20
        const mediaType = filters.mediaType || "all"
        const normalizedFilters = { page, limit, mediaType }
        const cached = getCachedSection(userId, section, normalizedFilters)

        if (cached) return cached

        const version = getRecommendationCacheVersion(userId)
        const profile = await getOrLoadRecommendationProfile(
            userId,
            () => this.profileLoader(userId)
        )

        if (section === "favourites" && profile.favouriteLoadFailed) {
            throw toFavouriteLoadError(profile.favouriteLoadError)
        }

        const provider = this.getProvider()
        const providerResult = await provider[config.method](
            profile,
            normalizedFilters
        )
        const rawCandidates = Array.isArray(providerResult?.candidates)
            ? providerResult.candidates
            : []
        const fallback = Boolean(providerResult?.fallback)
        const candidateMap = new Map()

        rawCandidates.forEach((rawCandidate) => {
            const sanitized = sanitizeRecommendationCandidate(rawCandidate)

            if (!sanitized || sanitized.adult) return

            const key = getRecommendationTitleKey(
                sanitized.mediaType,
                sanitized.tmdbId
            )

            if (profile.consumedKeys?.has(key)) return
            if (mediaType !== "all" && sanitized.mediaType !== mediaType) return

            const existing = candidateMap.get(key)

            candidateMap.set(
                key,
                existing
                    ? mergeRecommendationCandidates(existing, sanitized)
                    : sanitized
            )
        })

        const ranked = rankRecommendationCandidates(
            Array.from(candidateMap.values()),
            { profile }
        )
        const totalItems = ranked.length
        const totalPages = totalItems > 0 ? Math.ceil(totalItems / limit) : 0
        const start = (page - 1) * limit
        const pageCandidates = ranked.slice(start, start + limit)
        const items = pageCandidates
            .map((candidate) => toRecommendationItem(candidate, {
                recommendationReason: buildRecommendationReason(candidate, {
                    section,
                    profile,
                    fallback
                }),
                recommendationScore: candidate.recommendationScore,
                rankingSignals: candidate.rankingSignals,
                source: getPrimaryRecommendationSource(candidate)
            }))
            .filter(Boolean)
        const reason = providerResult?.reason
            || (totalItems === 0 ? "no-matches" : null)
        const emptyReason = totalItems === 0 ? reason : null
        const message = buildSectionMessage({
            config,
            totalItems,
            page,
            totalPages,
            fallback,
            reason
        })
        const result = {
            section,
            title: config.title,
            subtitle: config.subtitle,
            message,
            items,
            pagination: {
                page,
                limit,
                totalItems,
                totalPages,
                hasMore: page < totalPages,
                hasNextPage: page < totalPages,
                hasPreviousPage: page > 1
            },
            filters: normalizedFilters,
            meta: {
                section,
                provider: provider.name || "tmdb",
                personalized: !fallback && totalItems > 0,
                fallback,
                fallbackUsed: fallback,
                reason,
                emptyReason,
                rankingMethod: RECOMMENDATION_RANKING_METHOD,
                rankingWeights: { ...RECOMMENDATION_RANKING_WEIGHTS },
                totalCandidates: totalItems,
                activity: {
                    diaryTitles: profile.diaryTitleCount || 0,
                    favourites: profile.favouriteCount || 0,
                    watchedTitles: profile.watchedTitleCount || 0,
                    watchHistoryEntries: profile.watchHistoryEntryCount || 0,
                    hasDiary: Boolean(profile.hasDiary),
                    hasFavourites: Boolean(profile.hasFavourites),
                    hasWatchHistory: Boolean(profile.hasWatchHistory)
                }
            }
        }

        if (!profile.favouriteLoadFailed) {
            setCachedSection(
                userId,
                section,
                normalizedFilters,
                result,
                version
            )
        }

        return result
    }

    getRecommended(userId, filters) {
        return this.getSection("recommended", userId, filters)
    }

    getBecauseYouWatched(userId, filters) {
        return this.getSection("because-you-watched", userId, filters)
    }

    getSimilarToFavourites(userId, filters) {
        return this.getSection("favourites", userId, filters)
    }

    getPreferredGenres(userId, filters) {
        return this.getSection("genres", userId, filters)
    }

    getDiscoverActors(userId, filters) {
        return this.getSection("actors", userId, filters)
    }
}

export const recommendationService = new RecommendationService()
