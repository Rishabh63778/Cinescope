export const RECOMMENDATION_SECTION_PAGE_SIZE = 12
export const RECOMMENDATION_MAX_PAGE = 100000
export const RECOMMENDATION_MAX_LIMIT = 50

export const RECOMMENDATION_SECTIONS = Object.freeze([
    Object.freeze({
        id: "recommended",
        endpoint: "/api/recommendations",
        eyebrow: "Curated for your taste",
        title: "Recommended for You",
        description: "A personalized mix of movies and TV shows ranked from your diary, favourites and watch activity.",
        accent: "gold",
        icon: "sparkle"
    }),
    Object.freeze({
        id: "because-you-watched",
        endpoint: "/api/recommendations/because-you-watched",
        eyebrow: "From your diary",
        title: "Because You Watched",
        description: "Movies and TV shows connected to titles you logged in your diary.",
        accent: "ember",
        icon: "book"
    }),
    Object.freeze({
        id: "favourites",
        endpoint: "/api/recommendations/favourites",
        eyebrow: "Inspired by your library",
        title: "Similar to Your Favourites",
        description: "Fresh picks inspired by the movies and TV shows you saved.",
        accent: "rose",
        icon: "heart"
    }),
    Object.freeze({
        id: "genres",
        endpoint: "/api/recommendations/genres",
        eyebrow: "Your taste in genres",
        title: "Your Preferred Genres",
        description: "Popular, well-rated titles from the genres you watch and save most.",
        accent: "sage",
        icon: "ticket"
    }),
    Object.freeze({
        id: "actors",
        endpoint: "/api/recommendations/actors",
        eyebrow: "People in your titles",
        title: "Discover New Actors",
        description: "More work from actors featured in titles you watched or saved.",
        accent: "sky",
        icon: "actor"
    })
])

export const EMPTY_RECOMMENDATION_ACTIVITY = Object.freeze({
    diaryTitles: 0,
    favourites: 0,
    watchedTitles: 0,
    watchHistoryEntries: 0,
    hasDiary: false,
    hasFavourites: false,
    hasWatchHistory: false
})

const toCount = (value) => {
    const numeric = Number(value)

    return Number.isFinite(numeric) && numeric > 0 ? Math.trunc(numeric) : 0
}

const toBoundedPositiveInteger = (value, fallback, max) => {
    if (value === undefined || value === null || value === "") return fallback

    const numeric = Number(value)

    if (!Number.isFinite(numeric)) return fallback

    const integer = Math.trunc(numeric)

    if (integer < 1) return fallback

    return Math.min(integer, max)
}

const toStringOr = (value, fallback = "") => (
    typeof value === "string" && value.trim() ? value.trim() : fallback
)

const normalizeDateString = (value) => {
    if (typeof value !== "string") return null

    const trimmed = value.trim()

    return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null
}

export const getRecommendationSectionConfig = (sectionId) => (
    RECOMMENDATION_SECTIONS.find((section) => section.id === sectionId)
    || RECOMMENDATION_SECTIONS[0]
)

export const buildRecommendationQuery = ({
    page = 1,
    limit = RECOMMENDATION_SECTION_PAGE_SIZE,
    mediaType = "all"
} = {}) => {
    const params = {
        page: toBoundedPositiveInteger(page, 1, RECOMMENDATION_MAX_PAGE),
        limit: toBoundedPositiveInteger(
            limit,
            RECOMMENDATION_SECTION_PAGE_SIZE,
            RECOMMENDATION_MAX_LIMIT
        )
    }

    if (mediaType === "movie" || mediaType === "tv") {
        params.mediaType = mediaType
    }

    return params
}

export const getRecommendationMediaType = (item) => (
    item?.mediaType === "tv" || item?.type === "tv" ? "tv" : "movie"
)

export const getRecommendationItemKey = (item) => {
    const tmdbId = Number(item?.tmdbId ?? item?.id)

    if (!Number.isSafeInteger(tmdbId) || tmdbId <= 0) return ""

    return `${getRecommendationMediaType(item)}:${tmdbId}`
}

export const normalizeRecommendationItem = (raw) => {
    if (!raw || typeof raw !== "object") return null

    const tmdbId = Number(raw.tmdbId ?? raw.id)

    if (!Number.isSafeInteger(tmdbId) || tmdbId <= 0) return null

    const mediaType = getRecommendationMediaType(raw)
    const title = toStringOr(raw.title, "") || toStringOr(raw.name, "Untitled")
    const overview = toStringOr(raw.overview, "") || toStringOr(raw.description, "")
    const posterUrl = toStringOr(raw.poster?.url, "") || toStringOr(raw.posterUrl, "")
    const posterPath = toStringOr(raw.poster?.path, "") || toStringOr(raw.posterPath, "")
    const backdropUrl = toStringOr(raw.backdrop?.url, "") || toStringOr(raw.backdropUrl, "")
    const backdropPath = toStringOr(raw.backdrop?.path, "") || toStringOr(raw.backdropPath, "")
    const genres = Array.isArray(raw.genre)
        ? raw.genre
            .map((name) => (typeof name === "string" ? name.trim() : ""))
            .filter(Boolean)
        : Array.isArray(raw.genres)
            ? raw.genres
                .map((genre) => (typeof genre?.name === "string" ? genre.name.trim() : ""))
                .filter(Boolean)
            : []
    const releaseDate = normalizeDateString(raw.releaseDate ?? raw.firstAirDate)
    const firstAirDate = mediaType === "tv"
        ? normalizeDateString(raw.firstAirDate ?? raw.releaseDate)
        : null
    const rawYear = Number(raw.year)
    const year = Number.isSafeInteger(rawYear) && rawYear > 0
        ? rawYear
        : releaseDate
            ? Number(releaseDate.slice(0, 4)) || null
            : null
    const rawRating = Number(raw.rating ?? raw.voteAverage)
    const rating = Number.isFinite(rawRating)
        ? Math.min(10, Math.max(0, Number(rawRating.toFixed(1))))
        : 0
    const rawVoteCount = Number(raw.voteCount)
    const voteCount = Number.isFinite(rawVoteCount) && rawVoteCount > 0
        ? Math.trunc(rawVoteCount)
        : 0
    const rawScore = Number(raw.recommendationScore)
    const recommendationScore = Number.isFinite(rawScore)
        ? Math.min(100, Math.max(0, Number(rawScore.toFixed(1))))
        : 0
    const rawSeasons = Number(raw.numberOfSeasons ?? raw.seasonCount)
    const numberOfSeasons = Number.isSafeInteger(rawSeasons) && rawSeasons > 0
        ? rawSeasons
        : null
    const normalized = {
        ...raw,
        id: tmdbId,
        tmdbId,
        mediaType,
        type: mediaType,
        title,
        overview,
        posterPath: posterPath || null,
        backdropPath: backdropPath || null,
        poster: posterUrl
            ? { path: posterPath || null, url: posterUrl }
            : null,
        posterUrl: posterUrl || null,
        backdrop: backdropUrl
            ? { path: backdropPath || null, url: backdropUrl }
            : null,
        backdropUrl: backdropUrl || null,
        releaseDate,
        firstAirDate,
        year,
        rating,
        voteAverage: rating,
        voteCount,
        genre: genres,
        recommendationReason: toStringOr(
            raw.recommendationReason,
            "Picked from your CineScope activity"
        ),
        recommendationScore
    }

    if (mediaType === "tv") {
        normalized.name = toStringOr(raw.name, title)
        normalized.numberOfSeasons = numberOfSeasons
        normalized.seasonCount = numberOfSeasons
    }

    return normalized
}

export const mergeRecommendationItems = (existing = [], incoming = []) => {
    const result = []
    const indexByKey = new Map()

    ;[
        ...(Array.isArray(existing) ? existing : []),
        ...(Array.isArray(incoming) ? incoming : [])
    ].forEach((raw) => {
        const item = normalizeRecommendationItem(raw)

        if (!item) return

        const key = getRecommendationItemKey(item)

        if (!key) return

        if (indexByKey.has(key)) {
            result[indexByKey.get(key)] = item
            return
        }

        indexByKey.set(key, result.length)
        result.push(item)
    })

    return result
}

export const createEmptyRecommendationPagination = (
    limit = RECOMMENDATION_SECTION_PAGE_SIZE
) => ({
    page: 1,
    limit,
    totalItems: 0,
    totalPages: 0,
    hasMore: false,
    hasNextPage: false,
    hasPreviousPage: false
})

export const normalizeRecommendationPagination = (
    pagination,
    {
        itemCount = 0,
        fallbackPage = 1,
        fallbackLimit = RECOMMENDATION_SECTION_PAGE_SIZE
    } = {}
) => {
    const page = toBoundedPositiveInteger(
        pagination?.page,
        fallbackPage,
        RECOMMENDATION_MAX_PAGE
    )
    const limit = toBoundedPositiveInteger(
        pagination?.limit,
        fallbackLimit,
        RECOMMENDATION_MAX_LIMIT
    )
    const rawTotalItems = Number(pagination?.totalItems)
    const totalItems = Number.isFinite(rawTotalItems)
        ? Math.max(0, Math.trunc(rawTotalItems))
        : Math.max(0, Math.trunc(Number(itemCount) || 0))
    const rawTotalPages = Number(pagination?.totalPages)
    const totalPages = Number.isFinite(rawTotalPages)
        ? Math.max(0, Math.trunc(rawTotalPages))
        : totalItems > 0
            ? Math.ceil(totalItems / limit)
            : 0
    const inferredHasNext = page < totalPages
    const hasNextPage = typeof pagination?.hasNextPage === "boolean"
        ? pagination.hasNextPage
        : typeof pagination?.hasMore === "boolean"
            ? pagination.hasMore
            : inferredHasNext
    const hasMore = typeof pagination?.hasMore === "boolean"
        ? pagination.hasMore
        : hasNextPage

    return {
        page,
        limit,
        totalItems,
        totalPages,
        hasMore,
        hasNextPage,
        hasPreviousPage: typeof pagination?.hasPreviousPage === "boolean"
            ? pagination.hasPreviousPage
            : page > 1
    }
}

export const normalizeRecommendationActivity = (activity) => {
    const diaryTitles = toCount(activity?.diaryTitles)
    const favourites = toCount(activity?.favourites)
    const watchedTitles = toCount(activity?.watchedTitles)
    const watchHistoryEntries = toCount(activity?.watchHistoryEntries)

    return {
        diaryTitles,
        favourites,
        watchedTitles,
        watchHistoryEntries,
        hasDiary: Boolean(activity?.hasDiary ?? diaryTitles > 0),
        hasFavourites: Boolean(activity?.hasFavourites ?? favourites > 0),
        hasWatchHistory: Boolean(
            activity?.hasWatchHistory ?? (watchHistoryEntries > 0 || watchedTitles > 0)
        )
    }
}

export const normalizeRecommendationMeta = (meta) => {
    const fallback = Boolean(meta?.fallback || meta?.fallbackUsed)

    return {
        section: toStringOr(meta?.section, ""),
        provider: toStringOr(meta?.provider, "tmdb"),
        personalized: Boolean(meta?.personalized),
        fallback,
        fallbackUsed: fallback,
        reason: typeof meta?.reason === "string" ? meta.reason : null,
        emptyReason: typeof meta?.emptyReason === "string" ? meta.emptyReason : null,
        rankingMethod: toStringOr(
            meta?.rankingMethod,
            "weighted-transparent-signals"
        ),
        rankingWeights: meta?.rankingWeights && typeof meta.rankingWeights === "object"
            ? { ...meta.rankingWeights }
            : null,
        totalCandidates: toCount(meta?.totalCandidates),
        activity: normalizeRecommendationActivity(meta?.activity)
    }
}

const extractRecommendationPayload = (response) => {
    if (!response || typeof response !== "object") return {}

    const body = response.data

    if (body && typeof body === "object" && !Array.isArray(body)) {
        if (
            body.data
            && typeof body.data === "object"
            && !Array.isArray(body.data)
        ) {
            return body.data
        }

        if (Array.isArray(body.items)) return body
    }

    if (Array.isArray(response.items)) return response

    return {}
}

export const normalizeRecommendationResponse = (
    response,
    fallbackSectionId = "recommended"
) => {
    const config = getRecommendationSectionConfig(fallbackSectionId)
    const payload = extractRecommendationPayload(response)
    const items = mergeRecommendationItems([], payload.items)
    const pagination = normalizeRecommendationPagination(payload.pagination, {
        itemCount: items.length
    })

    return {
        section: toStringOr(payload.section, config.id),
        title: toStringOr(payload.title, config.title),
        subtitle: toStringOr(payload.subtitle, config.description),
        message: toStringOr(payload.message, ""),
        items,
        pagination,
        filters: payload.filters && typeof payload.filters === "object"
            ? { ...payload.filters }
            : { page: pagination.page, limit: pagination.limit, mediaType: "all" },
        meta: normalizeRecommendationMeta(payload.meta)
    }
}

export const isCanceledRequest = (error) => (
    error?.code === "ERR_CANCELED"
    || error?.code === "ABORT_ERR"
    || error?.name === "CanceledError"
    || error?.name === "AbortError"
)

export const isUnauthorizedError = (error) => (
    error?.response?.status === 401
)

export const getRecommendationErrorMessage = (
    error,
    fallback = "Unable to load recommendations right now."
) => {
    if (isUnauthorizedError(error)) {
        return "Your session has expired. Sign in again to see your recommendations."
    }

    const serverMessage = error?.response?.data?.message

    if (typeof serverMessage === "string" && serverMessage.trim()) {
        return serverMessage.trim()
    }

    if (error?.response?.status === 429) {
        return "You're refreshing picks too quickly. Please wait a moment and try again."
    }

    if (error?.response?.status === 503) {
        return "Recommendations are temporarily unavailable. Please try again shortly."
    }

    return fallback
}

const toEmptyAction = (action, variant = null) => (
    variant ? { ...action, variant } : { ...action }
)

const EMPTY_ACTIONS = Object.freeze({
    browseMovies: Object.freeze({
        label: "Browse movies",
        to: "/movies",
        variant: "primary"
    }),
    browseTv: Object.freeze({
        label: "Browse TV shows",
        to: "/tv",
        variant: "secondary"
    }),
    openDiary: Object.freeze({
        label: "Open your diary",
        to: "/diary",
        variant: "primary"
    }),
    openFavourites: Object.freeze({
        label: "Open favourites",
        to: "/favourites",
        variant: "secondary"
    }),
    search: Object.freeze({
        label: "Search the catalogue",
        to: "/search",
        variant: "secondary"
    }),
    browseGenres: Object.freeze({
        label: "Browse genres",
        to: "/genres",
        variant: "secondary"
    })
})

export const getRecommendationEmptyState = (
    sectionId,
    { message = "", meta = null } = {}
) => {
    const reason = meta?.emptyReason || meta?.reason || ""
    const serverMessage = toStringOr(message, "")

    if (sectionId === "because-you-watched") {
        if (reason === "no-diary") {
            return {
                title: "Log your first watch",
                description: serverMessage || "Add a movie or TV show to your diary and this shelf will fill with titles connected to it.",
                actions: [
                    toEmptyAction(EMPTY_ACTIONS.openDiary),
                    toEmptyAction(EMPTY_ACTIONS.browseMovies, "secondary"),
                    toEmptyAction(EMPTY_ACTIONS.browseTv, "ghost")
                ]
            }
        }

        return {
            title: "No new diary matches yet",
            description: serverMessage || "We couldn't find fresh titles connected to your diary entries. Add more to your diary or refresh in a moment.",
            actions: [
                toEmptyAction(EMPTY_ACTIONS.openDiary),
                toEmptyAction(EMPTY_ACTIONS.search, "secondary")
            ]
        }
    }

    if (sectionId === "favourites") {
        if (reason === "no-favourites") {
            return {
                title: "Save a few favourites first",
                description: serverMessage || "Tap the heart on movies or TV shows you love and we'll surface fresh picks inspired by them.",
                actions: [
                    toEmptyAction(EMPTY_ACTIONS.browseMovies),
                    toEmptyAction(EMPTY_ACTIONS.browseTv, "secondary"),
                    toEmptyAction(EMPTY_ACTIONS.openFavourites, "ghost")
                ]
            }
        }

        return {
            title: "No new favourites-based picks yet",
            description: serverMessage || "We couldn't find fresh titles inspired by your favourites right now. Try refreshing or saving more titles.",
            actions: [
                toEmptyAction(EMPTY_ACTIONS.openFavourites),
                toEmptyAction(EMPTY_ACTIONS.search, "secondary")
            ]
        }
    }

    if (sectionId === "genres") {
        if (reason === "no-genres") {
            return {
                title: "We're still learning your genres",
                description: serverMessage || "Watch or save a few titles so we can learn the genres you enjoy most.",
                actions: [
                    toEmptyAction(EMPTY_ACTIONS.browseMovies),
                    toEmptyAction(EMPTY_ACTIONS.browseTv, "secondary"),
                    toEmptyAction(EMPTY_ACTIONS.browseGenres, "ghost")
                ]
            }
        }

        return {
            title: "No genre picks right now",
            description: serverMessage || "We couldn't find new titles in your preferred genres right now. Try refreshing in a moment.",
            actions: [
                toEmptyAction(EMPTY_ACTIONS.browseGenres),
                toEmptyAction(EMPTY_ACTIONS.browseMovies, "secondary")
            ]
        }
    }

    if (sectionId === "actors") {
        if (reason === "no-actors") {
            return {
                title: "Discover actors through your titles",
                description: serverMessage || "Log or favourite titles with cast details and we'll introduce you to more of their work.",
                actions: [
                    toEmptyAction(EMPTY_ACTIONS.openDiary),
                    toEmptyAction(EMPTY_ACTIONS.openFavourites, "secondary"),
                    toEmptyAction(EMPTY_ACTIONS.search, "ghost")
                ]
            }
        }

        return {
            title: "No new actor picks yet",
            description: serverMessage || "We couldn't find fresh titles from actors in your activity right now. Try refreshing or adding more titles.",
            actions: [
                toEmptyAction(EMPTY_ACTIONS.openDiary),
                toEmptyAction(EMPTY_ACTIONS.search, "secondary")
            ]
        }
    }

    if (reason === "no-activity") {
        return {
            title: "Start building your taste profile",
            description: serverMessage || "Log, save or watch a few titles and this page will fill with picks tailored to you.",
            actions: [
                toEmptyAction(EMPTY_ACTIONS.openDiary),
                toEmptyAction(EMPTY_ACTIONS.openFavourites, "secondary"),
                toEmptyAction(EMPTY_ACTIONS.browseMovies, "ghost")
            ]
        }
    }

    return {
        title: "No fresh picks just yet",
        description: serverMessage || "We couldn't find new titles to recommend right now. Try refreshing in a moment or add more titles to your activity.",
        actions: [
            toEmptyAction(EMPTY_ACTIONS.search, "primary"),
            toEmptyAction(EMPTY_ACTIONS.browseMovies, "secondary"),
            toEmptyAction(EMPTY_ACTIONS.openFavourites, "ghost")
        ]
    }
}

export const getRecommendationFallbackNote = (meta, message = "") => {
    if (!meta?.fallback && !meta?.fallbackUsed) return ""

    return toStringOr(
        message,
        "Starter picks while we learn your taste. Add titles to your diary or favourites to personalize this shelf."
    )
}

const formatTitleCount = (count, singular, plural) => (
    `${count} ${count === 1 ? singular : plural}`
)

export const getRecommendationsIntro = (activity) => {
    const normalized = normalizeRecommendationActivity(activity)
    const parts = []

    if (normalized.diaryTitles > 0) {
        parts.push(formatTitleCount(normalized.diaryTitles, "diary title", "diary titles"))
    }

    if (normalized.favourites > 0) {
        parts.push(formatTitleCount(normalized.favourites, "favourite", "favourites"))
    }

    if (normalized.watchedTitles > 0) {
        parts.push(formatTitleCount(normalized.watchedTitles, "watched title", "watched titles"))
    }

    if (parts.length === 0) {
        return "Your picks are shaped by what you log, save and watch — ranked with transparent taste signals, not guesswork. Start with your diary or favourites to personalize every shelf."
    }

    const summary = parts.length === 1
        ? parts[0]
        : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`

    return `Shaped by your ${summary} — ranked with transparent taste signals, not guesswork.`
}
