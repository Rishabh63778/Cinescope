import api from "./axios.js"
import { getWatchProvidersEndpoint } from "../utils/watchProviders.js"

const CACHE_TTL_MS = 5 * 60 * 1000
const MAX_CACHE_ENTRIES = 100

const responseCache = new Map()
const pendingRequests = new Map()

const getCacheKey = (mediaType, mediaId, country) => (
    `${mediaType}:${mediaId}:${country}`
)

const getCachedResponse = (key) => {
    const entry = responseCache.get(key)

    if (!entry) return null

    if (entry.expiresAt <= Date.now()) {
        responseCache.delete(key)
        return null
    }

    return entry.data
}

const setCachedResponse = (key, data) => {
    if (responseCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = responseCache.keys().next().value

        if (oldestKey !== undefined) {
            responseCache.delete(oldestKey)
        }
    }

    responseCache.set(key, {
        data,
        expiresAt: Date.now() + CACHE_TTL_MS
    })
}

export const fetchWatchProviders = async ({
    mediaType,
    mediaId,
    country
} = {}) => {
    const endpoint = getWatchProvidersEndpoint(mediaType, mediaId)
    const normalizedCountry = String(country || "").trim().toUpperCase()
    const key = getCacheKey(mediaType, mediaId, normalizedCountry)
    const cached = getCachedResponse(key)

    if (cached) return cached

    // React StrictMode and rapid country toggles can ask for the same
    // availability twice. Share the in-flight request instead of repeating it.
    const pending = pendingRequests.get(key)

    if (pending) return pending

    const request = api.get(endpoint, {
        params: { country: normalizedCountry }
    })
        .then((response) => {
            const data = response.data?.data

            if (!data || typeof data !== "object") {
                throw new Error("Invalid watch provider response")
            }

            setCachedResponse(key, data)
            return data
        })
        .finally(() => {
            pendingRequests.delete(key)
        })

    pendingRequests.set(key, request)

    return request
}

export const clearWatchProvidersCache = () => {
    responseCache.clear()
    pendingRequests.clear()
}
