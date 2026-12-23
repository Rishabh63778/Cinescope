const configuredTtl = Number(process.env.RECOMMENDATION_CACHE_TTL_MS)
const configuredMaxEntries = Number(process.env.RECOMMENDATION_CACHE_MAX_ENTRIES)

export const RECOMMENDATION_CACHE_TTL_MS = (
    Number.isFinite(configuredTtl) && configuredTtl > 0
        ? configuredTtl
        : 5 * 60 * 1000
)
export const RECOMMENDATION_CACHE_MAX_ENTRIES = (
    Number.isFinite(configuredMaxEntries) && configuredMaxEntries > 0
        ? Math.trunc(configuredMaxEntries)
        : 1000
)

export const createTtlCache = ({
    ttlMs = RECOMMENDATION_CACHE_TTL_MS,
    maxEntries = RECOMMENDATION_CACHE_MAX_ENTRIES,
    now = () => Date.now()
} = {}) => {
    const entries = new Map()

    const purgeExpired = (timestamp) => {
        entries.forEach((entry, key) => {
            if (entry.expiresAt <= timestamp) {
                entries.delete(key)
            }
        })
    }

    const get = (key) => {
        const entry = entries.get(key)

        if (!entry) return null

        if (entry.expiresAt <= now()) {
            entries.delete(key)
            return null
        }

        return entry.value
    }

    const set = (key, value, ttlOverrideMs) => {
        const timestamp = now()
        const effectiveTtl = Number.isFinite(ttlOverrideMs) && ttlOverrideMs > 0
            ? ttlOverrideMs
            : ttlMs

        if (entries.has(key)) {
            entries.delete(key)
        } else if (entries.size >= maxEntries) {
            purgeExpired(timestamp)

            while (entries.size >= maxEntries) {
                const oldestKey = entries.keys().next().value

                if (oldestKey === undefined) break

                entries.delete(oldestKey)
            }
        }

        entries.set(key, {
            value,
            expiresAt: timestamp + effectiveTtl
        })

        return value
    }

    const remove = (key) => entries.delete(key)

    const deleteByPrefix = (prefix) => {
        let removed = 0

        entries.forEach((entry, key) => {
            if (key.startsWith(prefix)) {
                entries.delete(key)
                removed += 1
            }
        })

        return removed
    }

    const clear = () => entries.clear()

    const size = () => entries.size

    return {
        get,
        set,
        delete: remove,
        deleteByPrefix,
        clear,
        size
    }
}

const profileCache = createTtlCache()
const sectionCache = createTtlCache()
const userVersions = new Map()
const inFlightProfiles = new Map()

const toUserKey = (userId) => String(userId)

const getSectionCacheKey = (userKey, section, filters = {}) => {
    const page = Number(filters.page) || 1
    const limit = Number(filters.limit) || 20
    const mediaType = filters.mediaType || "all"

    return `${userKey}:section:${section}:${page}:${limit}:${mediaType}`
}

export const getRecommendationCacheVersion = (userId) => (
    userVersions.get(toUserKey(userId)) || 0
)

export const invalidateRecommendationCache = (userId) => {
    if (userId === undefined || userId === null) return

    const userKey = toUserKey(userId)
    const nextVersion = getRecommendationCacheVersion(userKey) + 1

    userVersions.set(userKey, nextVersion)
    profileCache.deleteByPrefix(`${userKey}:`)
    sectionCache.deleteByPrefix(`${userKey}:`)
    inFlightProfiles.delete(userKey)
}

export const clearRecommendationCache = () => {
    profileCache.clear()
    sectionCache.clear()
    userVersions.clear()
    inFlightProfiles.clear()
}

export const getCachedSection = (userId, section, filters) => (
    sectionCache.get(getSectionCacheKey(toUserKey(userId), section, filters))
)

export const setCachedSection = (
    userId,
    section,
    filters,
    value,
    expectedVersion = getRecommendationCacheVersion(userId)
) => {
    const userKey = toUserKey(userId)

    if (expectedVersion !== getRecommendationCacheVersion(userKey)) {
        return null
    }

    return sectionCache.set(
        getSectionCacheKey(userKey, section, filters),
        value
    )
}

export const getOrLoadRecommendationProfile = async (userId, loader) => {
    const userKey = toUserKey(userId)
    const version = getRecommendationCacheVersion(userKey)
    const cached = profileCache.get(`${userKey}:profile`)

    if (cached) return cached

    const existing = inFlightProfiles.get(userKey)

    if (existing && existing.version === version) {
        return existing.promise
    }

    const promise = (async () => {
        try {
            const profile = await loader()

            if (
                version === getRecommendationCacheVersion(userKey)
                && !profile?.favouriteLoadFailed
            ) {
                profileCache.set(`${userKey}:profile`, profile)
            }

            return profile
        } finally {
            if (inFlightProfiles.get(userKey)?.promise === promise) {
                inFlightProfiles.delete(userKey)
            }
        }
    })()

    inFlightProfiles.set(userKey, {
        promise,
        version
    })

    return promise
}
