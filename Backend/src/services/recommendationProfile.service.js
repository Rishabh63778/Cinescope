import { diaryEntry } from "../models/diary.models.js"
import { favourite } from "../models/favourite.models.js"
import { watchHistory } from "../models/watchHistory.models.js"
import { getDiaryMediaMetadata } from "./tmdb.service.js"
import { getRecommendationTitleKey } from "../utils/recommendationItems.js"

const DIARY_LIMIT = 2000
const FAVOURITES_LIMIT = 200
const WATCH_HISTORY_LIMIT = 100
const WATCH_HISTORY_METADATA_LIMIT = 20
const METADATA_CONCURRENCY = 5
const TOP_GENRES_LIMIT = 12
const TOP_ACTORS_LIMIT = 12

const toPositiveInteger = (value) => {
    const numeric = Number(value)

    return Number.isSafeInteger(numeric) && numeric > 0 ? numeric : null
}

const normalizeMediaType = (value) => (value === "tv" ? "tv" : "movie")

const sanitizeGenres = (rawGenres) => {
    const seen = new Set()
    const genres = []

    ;(Array.isArray(rawGenres) ? rawGenres : []).forEach((genre) => {
        const id = toPositiveInteger(genre?.id)
        const name = typeof genre?.name === "string" ? genre.name.trim().slice(0, 100) : ""

        if (!id || !name || seen.has(id)) return

        seen.add(id)
        genres.push({ id, name })
    })

    return genres
}

const sanitizeCast = (rawCast) => {
    const seen = new Set()
    const cast = []

    ;(Array.isArray(rawCast) ? rawCast : []).forEach((member) => {
        const id = toPositiveInteger(member?.id)
        const name = typeof member?.name === "string" ? member.name.trim().slice(0, 150) : ""

        if (!id || !name || seen.has(id)) return

        seen.add(id)
        cast.push({ id, name })
    })

    return cast
}

const toPlainDocument = (doc) => {
    if (!doc) return null

    if (typeof doc.toObject === "function") {
        return doc.toObject()
    }

    return doc
}

const toDate = (value) => {
    if (!value) return null

    const date = value instanceof Date ? value : new Date(value)

    return Number.isNaN(date.getTime()) ? null : date
}

const mapWithConcurrency = async (items, concurrency, worker) => {
    const results = new Array(items.length)
    let cursor = 0

    const runWorker = async () => {
        while (cursor < items.length) {
            const index = cursor
            cursor += 1

            try {
                results[index] = {
                    status: "fulfilled",
                    value: await worker(items[index], index)
                }
            } catch (error) {
                results[index] = {
                    status: "rejected",
                    reason: error
                }
            }
        }
    }

    const workerCount = Math.min(concurrency, items.length)

    await Promise.all(
        Array.from({ length: workerCount }, () => runWorker())
    )

    return results
}

const toTitleRecord = ({
    tmdbId,
    mediaType,
    title,
    posterPath = null,
    releaseDate = null,
    genres = [],
    cast = [],
    watchedAt = null,
    favouritedAt = null,
    watchCount = 1,
    origin = "diary"
}) => {
    const normalizedMediaType = normalizeMediaType(mediaType)

    return {
        key: getRecommendationTitleKey(normalizedMediaType, tmdbId),
        tmdbId,
        mediaType: normalizedMediaType,
        title: String(title || "Untitled").trim().slice(0, 300) || "Untitled",
        posterPath: typeof posterPath === "string" && posterPath.startsWith("/")
            ? posterPath
            : null,
        releaseDate: typeof releaseDate === "string" ? releaseDate : null,
        genres: sanitizeGenres(genres),
        cast: sanitizeCast(cast),
        watchedAt,
        favouritedAt,
        watchCount,
        origin
    }
}

const buildGenreCounts = (titles) => {
    const counts = new Map()
    const names = new Map()

    titles.forEach((title) => {
        title.genres.forEach((genre) => {
            counts.set(genre.id, (counts.get(genre.id) || 0) + 1)
            if (!names.has(genre.id)) names.set(genre.id, genre.name)
        })
    })

    return { counts, names }
}

const buildActorCounts = (titles) => {
    const counts = new Map()
    const names = new Map()

    titles.forEach((title) => {
        title.cast.forEach((member) => {
            counts.set(member.id, (counts.get(member.id) || 0) + 1)
            if (!names.has(member.id)) names.set(member.id, member.name)
        })
    })

    return { counts, names }
}

const normalizeCountMap = (counts) => {
    const max = Math.max(0, ...counts.values())
    const affinity = new Map()

    if (max <= 0) return affinity

    counts.forEach((count, id) => {
        affinity.set(id, count / max)
    })

    return affinity
}

const collectActorIds = (titles) => {
    const ids = new Set()

    titles.forEach((title) => {
        title.cast.forEach((member) => ids.add(member.id))
    })

    return ids
}

const buildGenreSeeds = (counts, names) => (
    Array.from(counts.entries())
        .map(([id, count]) => ({
            id,
            name: names.get(id) || `Genre ${id}`,
            count
        }))
        .sort((a, b) => {
            if (b.count !== a.count) return b.count - a.count

            return a.name.localeCompare(b.name)
        })
        .slice(0, TOP_GENRES_LIMIT)
)

const buildActorSeeds = (counts, names) => (
    Array.from(counts.entries())
        .map(([id, titleCount]) => ({
            id,
            name: names.get(id) || `Actor ${id}`,
            titleCount
        }))
        .sort((a, b) => {
            if (b.titleCount !== a.titleCount) return b.titleCount - a.titleCount

            return a.name.localeCompare(b.name)
        })
        .slice(0, TOP_ACTORS_LIMIT)
)

const loadDiaryTitles = async (userId) => {
    const documents = await diaryEntry.find({ user: userId })
        .sort({ watchedAt: -1, _id: -1 })
        .limit(DIARY_LIMIT)
        .lean()
    const rows = Array.isArray(documents) ? documents : []
    const byKey = new Map()

    rows.forEach((rawDocument) => {
        const doc = toPlainDocument(rawDocument)
        if (!doc) return

        const tmdbId = toPositiveInteger(doc.tmdbId)
        if (!tmdbId) return

        const mediaType = normalizeMediaType(doc.mediaType)
        const key = getRecommendationTitleKey(mediaType, tmdbId)
        const existing = byKey.get(key)

        if (existing) {
            existing.watchCount += 1
            return
        }

        byKey.set(key, toTitleRecord({
            tmdbId,
            mediaType,
            title: doc.title,
            posterPath: doc.posterPath,
            releaseDate: doc.releaseDate,
            genres: doc.genres,
            cast: doc.cast,
            watchedAt: toDate(doc.watchedAt),
            watchCount: 1,
            origin: "diary"
        }))
    })

    return {
        titles: Array.from(byKey.values()),
        entryCount: rows.length
    }
}

const loadFavourites = async (userId) => {
    const documents = await favourite.find({ user: userId })
        .sort({ createdAt: -1 })
        .limit(FAVOURITES_LIMIT)
        .lean()
    const rows = Array.isArray(documents) ? documents : []
    const seen = new Set()
    const refs = []

    rows.forEach((rawDocument) => {
        const doc = toPlainDocument(rawDocument)
        if (!doc) return

        const tmdbId = toPositiveInteger(
            doc.movieId ?? doc.mediaId ?? doc.tmdbId
        )

        if (!tmdbId) return

        const mediaType = normalizeMediaType(doc.mediaType)
        const key = getRecommendationTitleKey(mediaType, tmdbId)

        if (seen.has(key)) return
        seen.add(key)

        refs.push({
            key,
            tmdbId,
            mediaType,
            favouritedAt: toDate(doc.createdAt)
        })
    })

    if (refs.length === 0) {
        return {
            titles: [],
            savedKeys: new Set(),
            totalCount: 0,
            loadFailed: false,
            loadError: null
        }
    }

    const settled = await mapWithConcurrency(
        refs.slice(0, FAVOURITES_LIMIT),
        METADATA_CONCURRENCY,
        (ref) => getDiaryMediaMetadata(ref.tmdbId, ref.mediaType)
    )
    const titles = []
    const errors = []

    settled.forEach((result, index) => {
        const ref = refs[index]

        if (result.status === "fulfilled" && result.value) {
            const metadata = result.value

            titles.push(toTitleRecord({
                tmdbId: ref.tmdbId,
                mediaType: ref.mediaType,
                title: metadata.title,
                posterPath: metadata.posterPath,
                releaseDate: metadata.releaseDate,
                genres: metadata.genres,
                cast: metadata.cast,
                favouritedAt: ref.favouritedAt,
                origin: "favourite"
            }))
            return
        }

        if (result.status === "rejected") {
            const statusCode = Number(
                result.reason?.statusCode || result.reason?.status
            )

            // A favourite that no longer exists in TMDB is simply skipped; it
            // should not make the whole section look like an upstream outage.
            if (statusCode !== 404) {
                errors.push(result.reason)
            }
        }
    })

    return {
        titles,
        savedKeys: new Set(refs.map((ref) => ref.key)),
        totalCount: refs.length,
        loadFailed: refs.length > 0 && titles.length === 0 && errors.length > 0,
        loadError: errors[0] || null
    }
}

const loadWatchHistoryTitles = async (userId, diaryKeys) => {
    const documents = await watchHistory.find({ user: userId })
        .sort({ watchedAt: -1 })
        .limit(WATCH_HISTORY_LIMIT)
        .lean()
    const rows = Array.isArray(documents) ? documents : []
    const refs = []
    const seen = new Set()

    rows.forEach((rawDocument) => {
        const doc = toPlainDocument(rawDocument)
        if (!doc) return

        const tmdbId = toPositiveInteger(doc.movieId ?? doc.tmdbId)
        if (!tmdbId) return

        const key = getRecommendationTitleKey("movie", tmdbId)

        if (seen.has(key)) return
        seen.add(key)

        refs.push({
            key,
            tmdbId,
            mediaType: "movie",
            watchedAt: toDate(doc.watchedAt)
        })
    })

    const watchedKeys = new Set(refs.map((ref) => ref.key))

    if (refs.length === 0) {
        return {
            titles: [],
            watchedKeys,
            entryCount: rows.length
        }
    }

    const metadataRefs = refs
        .filter((ref) => !diaryKeys.has(ref.key))
        .slice(0, WATCH_HISTORY_METADATA_LIMIT)

    if (metadataRefs.length === 0) {
        return {
            titles: [],
            watchedKeys,
            entryCount: rows.length
        }
    }

    const settled = await mapWithConcurrency(
        metadataRefs,
        METADATA_CONCURRENCY,
        (ref) => getDiaryMediaMetadata(ref.tmdbId, "movie")
    )
    const titles = []

    settled.forEach((result, index) => {
        if (result.status !== "fulfilled" || !result.value) return

        const ref = metadataRefs[index]
        const metadata = result.value

        titles.push(toTitleRecord({
            tmdbId: ref.tmdbId,
            mediaType: "movie",
            title: metadata.title,
            posterPath: metadata.posterPath,
            releaseDate: metadata.releaseDate,
            genres: metadata.genres,
            cast: metadata.cast,
            watchedAt: ref.watchedAt,
            origin: "watch-history"
        }))
    })

    return {
        titles,
        watchedKeys,
        entryCount: rows.length
    }
}

export const buildRecommendationProfile = async (userId) => {
    // Diary entries already carry a compact metadata snapshot, so loading them
    // first lets watch-history enrichment skip titles already in the diary.
    const diary = await loadDiaryTitles(userId)
    const diaryTitles = diary.titles
    const diaryKeys = new Set(diaryTitles.map((title) => title.key))
    const [favourites, history] = await Promise.all([
        loadFavourites(userId),
        loadWatchHistoryTitles(userId, diaryKeys)
    ])
    const favouriteKeys = favourites.savedKeys

    const watchedByKey = new Map()

    diaryTitles.forEach((title) => watchedByKey.set(title.key, title))
    history.titles.forEach((title) => {
        if (!diaryKeys.has(title.key) && !watchedByKey.has(title.key)) {
            watchedByKey.set(title.key, title)
        }
    })

    const watchedTitles = Array.from(watchedByKey.values())
    const titlesByKey = new Map(watchedByKey)

    favourites.titles.forEach((title) => {
        if (!titlesByKey.has(title.key)) titlesByKey.set(title.key, title)
    })

    const allTitles = Array.from(titlesByKey.values())
    const watchedKeys = new Set([
        ...diaryKeys,
        ...history.watchedKeys
    ])
    const consumedKeys = new Set([
        ...watchedKeys,
        ...favouriteKeys
    ])
    const genreStats = buildGenreCounts(allTitles)
    const watchedGenreStats = buildGenreCounts(watchedTitles)
    const favouriteGenreStats = buildGenreCounts(favourites.titles)
    const actorStats = buildActorCounts(allTitles)
    const watchedActorIds = collectActorIds(watchedTitles)
    const favouriteActorIds = collectActorIds(favourites.titles)

    return {
        userId: String(userId),
        titles: allTitles,
        diaryTitles,
        watchedTitles,
        favourites: favourites.titles,
        diaryCount: diary.entryCount,
        diaryTitleCount: diaryTitles.length,
        watchHistoryEntryCount: history.entryCount,
        watchHistoryTitleCount: history.titles.length,
        watchedTitleCount: watchedTitles.length,
        favouriteTotalCount: favourites.totalCount,
        favouriteCount: favourites.titles.length,
        hasWatched: watchedKeys.size > 0,
        hasFavourites: favourites.titles.length > 0,
        hasDiary: diaryTitles.length > 0,
        hasWatchHistory: history.watchedKeys.size > 0,
        watchedKeys,
        favouriteKeys,
        consumedKeys,
        genreNameById: genreStats.names,
        actorNameById: actorStats.names,
        actorTitleCounts: actorStats.counts,
        genreAffinity: normalizeCountMap(genreStats.counts),
        watchedGenreAffinity: normalizeCountMap(watchedGenreStats.counts),
        favouriteGenreAffinity: normalizeCountMap(favouriteGenreStats.counts),
        watchedActorIds,
        favouriteActorIds,
        topGenres: buildGenreSeeds(genreStats.counts, genreStats.names),
        topActors: buildActorSeeds(actorStats.counts, actorStats.names),
        favouriteLoadFailed: favourites.loadFailed,
        favouriteLoadError: favourites.loadError
    }
}
