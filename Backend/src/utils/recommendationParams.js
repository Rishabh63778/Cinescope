import ApiError from "./apierror.js"

export const DEFAULT_RECOMMENDATION_LIMIT = 20
export const MAX_RECOMMENDATION_LIMIT = 50

const MAX_PAGE = 100000
const MEDIA_TYPES = new Set(["movie", "tv"])

const parsePositiveInteger = (value, { name, fallback, min, max }) => {
    if (value === undefined || value === null || value === "") return fallback

    const raw = String(value).trim()

    if (!/^\d+$/.test(raw)) {
        throw new ApiError(400, `Invalid ${name}`)
    }

    const parsed = Number(raw)

    if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
        throw new ApiError(400, `Invalid ${name}`)
    }

    return parsed
}

export const parseRecommendationFilters = (query = {}) => {
    const page = parsePositiveInteger(query.page, {
        name: "page",
        fallback: 1,
        min: 1,
        max: MAX_PAGE
    })
    const limit = parsePositiveInteger(query.limit, {
        name: "limit",
        fallback: DEFAULT_RECOMMENDATION_LIMIT,
        min: 1,
        max: MAX_RECOMMENDATION_LIMIT
    })

    const rawMediaType = query.mediaType ?? query.type
    let mediaType = "all"

    if (
        rawMediaType !== undefined
        && rawMediaType !== null
        && String(rawMediaType).trim() !== ""
    ) {
        const normalized = String(rawMediaType).trim().toLowerCase()

        if (normalized === "all") {
            mediaType = "all"
        } else if (MEDIA_TYPES.has(normalized)) {
            mediaType = normalized
        } else {
            throw new ApiError(400, "Media type must be movie, tv or all")
        }
    }

    return {
        page,
        limit,
        mediaType
    }
}
