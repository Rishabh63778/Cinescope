import mongoose from "mongoose"
import ApiError from "../utils/apierror.js"
import { diaryEntry } from "../models/diary.models.js"
import {
    buildTmdbImageUrl,
    getDiaryMediaMetadata
} from "./tmdb.service.js"
import {
    MONTHS,
    formatWatchedDate,
    getTitleKey,
    getUtcYearBounds
} from "../utils/diary.js"

const WATCHED_TITLES_LIMIT = 2000
const RECENT_ENTRIES_LIMIT = 5
const TOP_GENRES_LIMIT = 20
const TOP_ACTORS_LIMIT = 20

const toObjectId = (value) => {
    if (value instanceof mongoose.Types.ObjectId) return value

    return new mongoose.Types.ObjectId(String(value))
}

const toPlainEntry = (entry) => {
    if (!entry) return null

    if (typeof entry.toObject === "function") {
        return entry.toObject()
    }

    return entry
}

const toIsoString = (value) => {
    if (!value) return null

    const date = value instanceof Date ? value : new Date(value)

    return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

const sanitizeGenres = (genres) => {
    const seen = new Set()
    const result = []

    ;(Array.isArray(genres) ? genres : []).forEach((genre) => {
        const id = Number(genre?.id)
        const name = typeof genre?.name === "string" ? genre.name.trim() : ""

        if (!Number.isSafeInteger(id) || id < 1 || !name || seen.has(id)) {
            return
        }

        seen.add(id)
        result.push({ id, name })
    })

    return result
}

const sanitizeCast = (cast) => {
    const seen = new Set()
    const result = []

    ;(Array.isArray(cast) ? cast : []).forEach((member) => {
        const id = Number(member?.id)
        const name = typeof member?.name === "string" ? member.name.trim() : ""

        if (!Number.isSafeInteger(id) || id < 1 || !name || seen.has(id)) {
            return
        }

        seen.add(id)
        result.push({
            id,
            name,
            profilePath: typeof member.profilePath === "string" && member.profilePath
                ? member.profilePath
                : null,
            profileUrl: buildTmdbImageUrl(member.profilePath, "w185"),
            order: Number.isFinite(Number(member.order))
                ? Number(member.order)
                : result.length
        })
    })

    return result
}

const serializeEntry = (entry, annotation = {}) => {
    const plain = toPlainEntry(entry)
    const watchedAt = new Date(plain.watchedAt)
    const hasValidWatchedAt = !Number.isNaN(watchedAt.getTime())
    const watchNumber = Number.isFinite(annotation.watchNumber)
        ? annotation.watchNumber
        : null
    const titleWatchCount = Number.isFinite(annotation.titleWatchCount)
        ? annotation.titleWatchCount
        : null

    return {
        id: String(plain._id),
        tmdbId: Number(plain.tmdbId),
        mediaType: plain.mediaType === "tv" ? "tv" : "movie",
        title: plain.title || "Untitled",
        posterPath: plain.posterPath || null,
        posterUrl: buildTmdbImageUrl(plain.posterPath, "w500"),
        releaseDate: plain.releaseDate || null,
        genres: sanitizeGenres(plain.genres),
        cast: sanitizeCast(plain.cast),
        watchedAt: hasValidWatchedAt ? watchedAt.toISOString() : null,
        watchedDate: hasValidWatchedAt ? formatWatchedDate(watchedAt) : null,
        watchNumber,
        isRewatch: watchNumber !== null ? watchNumber > 1 : false,
        titleWatchCount,
        createdAt: toIsoString(plain.createdAt),
        updatedAt: toIsoString(plain.updatedAt)
    }
}

const compareTitleEntries = (a, b) => {
    const aTime = new Date(a.watchedAt).getTime()
    const bTime = new Date(b.watchedAt).getTime()

    if (aTime !== bTime) return aTime - bTime

    return String(a._id).localeCompare(String(b._id))
}

// Builds deterministic watch numbers (oldest viewing = 1) per media title.
const buildTitleBuckets = (documents = []) => {
    const buckets = new Map()

    documents.forEach((doc) => {
        const plain = toPlainEntry(doc)
        const key = getTitleKey(plain.mediaType, plain.tmdbId)
        const bucket = buckets.get(key) || []

        bucket.push(plain)
        buckets.set(key, bucket)
    })

    const ordered = new Map()

    buckets.forEach((bucket, key) => {
        bucket.sort(compareTitleEntries)
        ordered.set(key, {
            ids: bucket.map((entry) => String(entry._id)),
            count: bucket.length
        })
    })

    return ordered
}

const fetchTitleDocuments = async (userId, entries) => {
    const uniqueTitles = new Map()

    entries.forEach((entry) => {
        const mediaType = entry.mediaType === "tv" ? "tv" : "movie"
        const tmdbId = Number(entry.tmdbId)

        uniqueTitles.set(getTitleKey(mediaType, tmdbId), { mediaType, tmdbId })
    })

    const titleList = Array.from(uniqueTitles.values())

    if (!titleList.length) return []

    const filter = titleList.length === 1
        ? {
            user: userId,
            mediaType: titleList[0].mediaType,
            tmdbId: titleList[0].tmdbId
        }
        : {
            user: userId,
            $or: titleList.map(({ mediaType, tmdbId }) => ({
                mediaType,
                tmdbId
            }))
        }

    return diaryEntry.find(filter)
        .select("_id mediaType tmdbId watchedAt")
        .sort({ watchedAt: 1, _id: 1 })
        .lean()
}

// Adds watchNumber / isRewatch / titleWatchCount to a list of entries.
// Passing titleDocuments avoids an extra query when every entry already
// belongs to one title.
export const annotateEntries = async (
    userId,
    entries,
    { titleDocuments = null } = {}
) => {
    const plainEntries = entries.map(toPlainEntry).filter(Boolean)

    if (!plainEntries.length) return []

    const scopedDocuments = titleDocuments || await fetchTitleDocuments(
        userId,
        plainEntries
    )
    const buckets = buildTitleBuckets(scopedDocuments)

    return plainEntries.map((entry) => {
        const key = getTitleKey(entry.mediaType, entry.tmdbId)
        const bucket = buckets.get(key)
        const position = bucket
            ? bucket.ids.indexOf(String(entry._id))
            : -1

        return serializeEntry(
            entry,
            position >= 0
                ? {
                    watchNumber: position + 1,
                    titleWatchCount: bucket.count
                }
                : {}
        )
    })
}

const getSnapshotFromEntry = (entry) => ({
    title: entry.title,
    posterPath: entry.posterPath || null,
    releaseDate: entry.releaseDate || null,
    genres: sanitizeGenres(entry.genres),
    cast: sanitizeCast(entry.cast).map(({ profileUrl, ...member }) => member)
})

// Rewatches reuse the newest snapshot for the same user + title, so TMDB is
// only contacted the first time a title is logged.
const getOrBuildDiarySnapshot = async (userId, mediaType, tmdbId) => {
    const existing = await diaryEntry.findOne({
        user: userId,
        mediaType,
        tmdbId
    })
        .sort({ watchedAt: -1, _id: -1 })
        .lean()

    if (existing) {
        return getSnapshotFromEntry(existing)
    }

    const metadata = await getDiaryMediaMetadata(tmdbId, mediaType)

    return {
        title: metadata.title,
        posterPath: metadata.posterPath,
        releaseDate: metadata.releaseDate,
        genres: sanitizeGenres(metadata.genres),
        cast: sanitizeCast(metadata.cast).map(({ profileUrl, ...member }) => member)
    }
}

const createDiaryEntryForUser = async ({
    userId,
    mediaType,
    tmdbId,
    watchedAt
}) => {
    const snapshot = await getOrBuildDiarySnapshot(userId, mediaType, tmdbId)
    const created = await diaryEntry.create({
        user: userId,
        mediaType,
        tmdbId,
        watchedAt,
        ...snapshot
    })
    const [serialized] = await annotateEntries(userId, [created])

    return serialized
}

const listDiaryEntriesForUser = async (
    userId,
    { mediaType, sort, page, limit, skip }
) => {
    const filter = { user: userId }

    if (mediaType) {
        filter.mediaType = mediaType
    }

    const sortOrder = sort === "oldest"
        ? { watchedAt: 1, _id: 1 }
        : { watchedAt: -1, _id: -1 }

    const [total, entries] = await Promise.all([
        diaryEntry.countDocuments(filter),
        diaryEntry.find(filter)
            .sort(sortOrder)
            .skip(skip)
            .limit(limit)
            .lean()
    ])

    const serialized = await annotateEntries(userId, entries)

    return {
        entries: serialized,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            hasMore: skip + serialized.length < total
        }
    }
}

const getDiaryEntryForUser = async (userId, entryId) => {
    const entry = await diaryEntry.findOne({
        _id: entryId,
        user: userId
    }).lean()

    if (!entry) {
        throw new ApiError(404, "Diary entry not found")
    }

    const [serialized] = await annotateEntries(userId, [entry])

    return serialized
}

const updateDiaryEntryForUser = async (userId, entryId, watchedAt) => {
    const updated = await diaryEntry.findOneAndUpdate(
        {
            _id: entryId,
            user: userId
        },
        {
            $set: { watchedAt }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    )

    if (!updated) {
        throw new ApiError(404, "Diary entry not found")
    }

    const [serialized] = await annotateEntries(userId, [updated])

    return serialized
}

const deleteDiaryEntryForUser = async (userId, entryId) => {
    const deleted = await diaryEntry.findOneAndDelete({
        _id: entryId,
        user: userId
    })

    if (!deleted) {
        throw new ApiError(404, "Diary entry not found")
    }

    const plain = toPlainEntry(deleted)
    const remainingWatchCount = await diaryEntry.countDocuments({
        user: userId,
        mediaType: plain.mediaType,
        tmdbId: plain.tmdbId
    })

    return {
        id: String(plain._id),
        entryId: String(plain._id),
        title: plain.title || "Untitled",
        mediaType: plain.mediaType,
        tmdbId: Number(plain.tmdbId),
        remainingWatchCount,
        isWatched: remainingWatchCount > 0
    }
}

const getDiaryStatusForUser = async (userId, mediaType, tmdbId) => {
    const entries = await diaryEntry.find({
        user: userId,
        mediaType,
        tmdbId
    })
        .sort({ watchedAt: 1, _id: 1 })
        .lean()

    const annotated = await annotateEntries(userId, entries, {
        titleDocuments: entries
    })
    const newestFirst = [...annotated].reverse()
    const latest = newestFirst[0] || null

    return {
        mediaType,
        tmdbId,
        isWatched: annotated.length > 0,
        watchCount: annotated.length,
        hasRewatches: annotated.length > 1,
        lastWatchedAt: latest?.watchedAt || null,
        lastWatchedDate: latest?.watchedDate || null,
        entries: newestFirst
    }
}

const getWatchedTitlesForUser = async (userId) => {
    const rows = await diaryEntry.aggregate([
        { $match: { user: toObjectId(userId) } },
        { $sort: { watchedAt: -1, _id: -1 } },
        {
            $group: {
                _id: {
                    mediaType: "$mediaType",
                    tmdbId: "$tmdbId"
                },
                title: { $first: "$title" },
                posterPath: { $first: "$posterPath" },
                releaseDate: { $first: "$releaseDate" },
                lastWatchedAt: { $first: "$watchedAt" },
                watchCount: { $sum: 1 }
            }
        },
        { $sort: { lastWatchedAt: -1, "_id.tmdbId": 1 } },
        { $limit: WATCHED_TITLES_LIMIT + 1 }
    ])

    const truncated = rows.length > WATCHED_TITLES_LIMIT
    const items = rows.slice(0, WATCHED_TITLES_LIMIT).map((row) => ({
        mediaType: row._id?.mediaType === "tv" ? "tv" : "movie",
        tmdbId: Number(row._id?.tmdbId),
        title: row.title || "Untitled",
        posterPath: row.posterPath || null,
        posterUrl: buildTmdbImageUrl(row.posterPath, "w500"),
        releaseDate: row.releaseDate || null,
        watchCount: Number(row.watchCount) || 0,
        isRewatch: (Number(row.watchCount) || 0) > 1,
        lastWatchedAt: toIsoString(row.lastWatchedAt),
        lastWatchedDate: row.lastWatchedAt
            ? formatWatchedDate(row.lastWatchedAt)
            : null
    }))

    return {
        items,
        count: items.length,
        truncated
    }
}

const getAvailableYears = async (userId) => {
    const rows = await diaryEntry.aggregate([
        { $match: { user: toObjectId(userId) } },
        {
            $group: {
                _id: { $year: "$watchedAt" }
            }
        },
        { $sort: { _id: -1 } }
    ])

    const years = new Set([new Date().getUTCFullYear()])

    rows.forEach((row) => {
        const year = Number(row._id)

        if (Number.isSafeInteger(year) && year > 0) {
            years.add(year)
        }
    })

    return Array.from(years).sort((a, b) => b - a)
}

export const assembleOverallStats = (facetResult, recentEntries = []) => {
    const summary = facetResult?.summary?.[0] || {}
    const totalEntries = Number(summary.totalEntries) || 0
    const movieEntries = Number(summary.movieEntries) || 0
    const tvEntries = Number(summary.tvEntries) || 0
    const titles = Array.isArray(summary.titles) ? summary.titles : []
    const uniqueTitles = titles.length
    const uniqueMovies = (Array.isArray(summary.movieIds) ? summary.movieIds : [])
        .filter((id) => id !== null && id !== undefined).length
    const uniqueTvShows = (Array.isArray(summary.tvIds) ? summary.tvIds : [])
        .filter((id) => id !== null && id !== undefined).length
    const viewingDays = Array.isArray(summary.viewingDays)
        ? summary.viewingDays.length
        : 0

    return {
        totalEntries,
        movieEntries,
        tvEntries,
        uniqueMovies,
        uniqueTvShows,
        uniqueTitles,
        totalRewatches: Math.max(0, totalEntries - uniqueTitles),
        viewingDays,
        firstWatchedAt: toIsoString(summary.firstWatchedAt),
        lastWatchedAt: toIsoString(summary.lastWatchedAt),
        recentEntries
    }
}

export const assembleMonthlyStats = (year, rows = [], availableYears = []) => {
    const byMonth = new Map()

    ;(Array.isArray(rows) ? rows : []).forEach((row) => {
        byMonth.set(Number(row._id), {
            entries: Number(row.entries) || 0,
            movies: Number(row.movies) || 0,
            tvShows: Number(row.tvShows) || 0
        })
    })

    const months = MONTHS.map(({ month, label, shortLabel }) => {
        const row = byMonth.get(month) || { entries: 0, movies: 0, tvShows: 0 }

        return {
            month,
            label,
            shortLabel,
            entries: row.entries,
            movies: row.movies,
            tvShows: row.tvShows
        }
    })

    let mostActiveMonth = null

    months.forEach((month) => {
        if (
            month.entries > 0
            && (!mostActiveMonth || month.entries > mostActiveMonth.entries)
        ) {
            mostActiveMonth = {
                month: month.month,
                label: month.label,
                shortLabel: month.shortLabel,
                entries: month.entries
            }
        }
    })

    const totalEntries = months.reduce((sum, month) => sum + month.entries, 0)
    const totalMovies = months.reduce((sum, month) => sum + month.movies, 0)
    const totalTvShows = months.reduce((sum, month) => sum + month.tvShows, 0)

    return {
        year,
        totalEntries,
        totalMovies,
        totalTvShows,
        mostActiveMonth,
        months,
        availableYears
    }
}

export const assembleYearlyStats = (year, facetResult, availableYears = []) => {
    const summary = facetResult?.summary?.[0] || {}
    const totalEntries = Number(summary.totalEntries) || 0
    const movieEntries = Number(summary.movieEntries) || 0
    const tvEntries = Number(summary.tvEntries) || 0
    const titles = Array.isArray(summary.titles) ? summary.titles : []
    const uniqueTitles = titles.length
    const uniqueMovies = (Array.isArray(summary.movieIds) ? summary.movieIds : [])
        .filter((id) => id !== null && id !== undefined).length
    const uniqueTvShows = (Array.isArray(summary.tvIds) ? summary.tvIds : [])
        .filter((id) => id !== null && id !== undefined).length
    const viewingDays = Array.isArray(summary.viewingDays)
        ? summary.viewingDays.length
        : 0

    const genres = (Array.isArray(facetResult?.genres) ? facetResult.genres : [])
        .map((genre) => {
            const titleCount = Number(genre.titleCount) || 0

            return {
                id: Number(genre._id),
                name: genre.name || "Unknown",
                titleCount,
                percentage: uniqueTitles > 0
                    ? Math.round((titleCount / uniqueTitles) * 1000) / 10
                    : 0
            }
        })
        .filter((genre) => genre.titleCount > 0 && Number.isSafeInteger(genre.id))

    const actors = (Array.isArray(facetResult?.actors) ? facetResult.actors : [])
        .map((actor) => ({
            id: Number(actor._id),
            name: actor.name || "Unknown",
            profilePath: actor.profilePath || null,
            profileUrl: buildTmdbImageUrl(actor.profilePath, "w185"),
            titleCount: Number(actor.titleCount) || 0,
            entryCount: Number(actor.entryCount) || 0,
            order: Number.isFinite(Number(actor.order)) ? Number(actor.order) : null
        }))
        .filter((actor) => (
            actor.titleCount > 0
            && Number.isSafeInteger(actor.id)
            && actor.id > 0
        ))

    let mostActiveMonth = null

    ;(Array.isArray(facetResult?.activeMonths) ? facetResult.activeMonths : [])
        .map((row) => ({
            month: Number(row._id),
            entries: Number(row.entries) || 0
        }))
        .filter((row) => row.month >= 1 && row.month <= 12)
        .sort((a, b) => a.month - b.month)
        .forEach((row) => {
            if (
                row.entries > 0
                && (!mostActiveMonth || row.entries > mostActiveMonth.entries)
            ) {
                const monthMeta = MONTHS[row.month - 1]

                mostActiveMonth = {
                    month: row.month,
                    label: monthMeta.label,
                    shortLabel: monthMeta.shortLabel,
                    entries: row.entries
                }
            }
        })

    return {
        scope: year === null ? "all" : String(year),
        year,
        isAllTime: year === null,
        totalEntries,
        movieEntries,
        tvEntries,
        uniqueMovies,
        uniqueTvShows,
        uniqueTitles,
        totalRewatches: Math.max(0, totalEntries - uniqueTitles),
        viewingDays,
        firstWatchedAt: toIsoString(summary.firstWatchedAt),
        lastWatchedAt: toIsoString(summary.lastWatchedAt),
        mostActiveMonth,
        genres,
        actors,
        availableYears
    }
}

const getOverallStats = async (userId) => {
    const [facetResult, availableYears] = await Promise.all([
        diaryEntry.aggregate([
            { $match: { user: toObjectId(userId) } },
            {
                $facet: {
                    summary: [
                        {
                            $group: {
                                _id: null,
                                totalEntries: { $sum: 1 },
                                movieEntries: {
                                    $sum: {
                                        $cond: [
                                            { $eq: ["$mediaType", "movie"] },
                                            1,
                                            0
                                        ]
                                    }
                                },
                                tvEntries: {
                                    $sum: {
                                        $cond: [
                                            { $eq: ["$mediaType", "tv"] },
                                            1,
                                            0
                                        ]
                                    }
                                },
                                titles: {
                                    $addToSet: {
                                        $concat: [
                                            "$mediaType",
                                            ":",
                                            { $toString: "$tmdbId" }
                                        ]
                                    }
                                },
                                movieIds: {
                                    $addToSet: {
                                        $cond: [
                                            { $eq: ["$mediaType", "movie"] },
                                            "$tmdbId",
                                            null
                                        ]
                                    }
                                },
                                tvIds: {
                                    $addToSet: {
                                        $cond: [
                                            { $eq: ["$mediaType", "tv"] },
                                            "$tmdbId",
                                            null
                                        ]
                                    }
                                },
                                viewingDays: {
                                    $addToSet: {
                                        $dateToString: {
                                            format: "%Y-%m-%d",
                                            date: "$watchedAt",
                                            timezone: "UTC"
                                        }
                                    }
                                },
                                firstWatchedAt: { $min: "$watchedAt" },
                                lastWatchedAt: { $max: "$watchedAt" }
                            }
                        }
                    ],
                    recent: [
                        { $sort: { watchedAt: -1, _id: -1 } },
                        { $limit: RECENT_ENTRIES_LIMIT }
                    ]
                }
            }
        ]),
        getAvailableYears(userId)
    ])

    const facet = facetResult?.[0] || {}
    const recentEntries = await annotateEntries(userId, facet.recent || [])

    return {
        ...assembleOverallStats(facet, recentEntries),
        availableYears
    }
}

const getMonthlyStats = async (userId, year) => {
    const { start, end } = getUtcYearBounds(year)

    const [rows, availableYears] = await Promise.all([
        diaryEntry.aggregate([
            {
                $match: {
                    user: toObjectId(userId),
                    watchedAt: { $gte: start, $lt: end }
                }
            },
            {
                $group: {
                    _id: { $month: "$watchedAt" },
                    entries: { $sum: 1 },
                    movies: {
                        $sum: {
                            $cond: [
                                { $eq: ["$mediaType", "movie"] },
                                1,
                                0
                            ]
                        }
                    },
                    tvShows: {
                        $sum: {
                            $cond: [
                                { $eq: ["$mediaType", "tv"] },
                                1,
                                0
                            ]
                        }
                    }
                }
            }
        ]),
        getAvailableYears(userId)
    ])

    const years = new Set(availableYears)
    years.add(year)

    return assembleMonthlyStats(
        year,
        rows,
        Array.from(years).sort((a, b) => b - a)
    )
}

const getYearlyStats = async (userId, year) => {
    const match = { user: toObjectId(userId) }

    if (year !== null) {
        const { start, end } = getUtcYearBounds(year)

        match.watchedAt = { $gte: start, $lt: end }
    }

    const [facetResult, availableYears] = await Promise.all([
        diaryEntry.aggregate([
            { $match: match },
            {
                $facet: {
                    summary: [
                        {
                            $group: {
                                _id: null,
                                totalEntries: { $sum: 1 },
                                movieEntries: {
                                    $sum: {
                                        $cond: [
                                            { $eq: ["$mediaType", "movie"] },
                                            1,
                                            0
                                        ]
                                    }
                                },
                                tvEntries: {
                                    $sum: {
                                        $cond: [
                                            { $eq: ["$mediaType", "tv"] },
                                            1,
                                            0
                                        ]
                                    }
                                },
                                titles: {
                                    $addToSet: {
                                        $concat: [
                                            "$mediaType",
                                            ":",
                                            { $toString: "$tmdbId" }
                                        ]
                                    }
                                },
                                movieIds: {
                                    $addToSet: {
                                        $cond: [
                                            { $eq: ["$mediaType", "movie"] },
                                            "$tmdbId",
                                            null
                                        ]
                                    }
                                },
                                tvIds: {
                                    $addToSet: {
                                        $cond: [
                                            { $eq: ["$mediaType", "tv"] },
                                            "$tmdbId",
                                            null
                                        ]
                                    }
                                },
                                viewingDays: {
                                    $addToSet: {
                                        $dateToString: {
                                            format: "%Y-%m-%d",
                                            date: "$watchedAt",
                                            timezone: "UTC"
                                        }
                                    }
                                },
                                firstWatchedAt: { $min: "$watchedAt" },
                                lastWatchedAt: { $max: "$watchedAt" }
                            }
                        }
                    ],
                    genres: [
                        { $unwind: "$genres" },
                        {
                            $group: {
                                _id: {
                                    titleKey: {
                                        $concat: [
                                            "$mediaType",
                                            ":",
                                            { $toString: "$tmdbId" }
                                        ]
                                    },
                                    genreId: "$genres.id"
                                },
                                name: { $first: "$genres.name" }
                            }
                        },
                        {
                            $group: {
                                _id: "$_id.genreId",
                                name: { $first: "$name" },
                                titleCount: { $sum: 1 }
                            }
                        },
                        { $sort: { titleCount: -1, name: 1 } },
                        { $limit: TOP_GENRES_LIMIT }
                    ],
                    actors: [
                        { $unwind: "$cast" },
                        {
                            $group: {
                                _id: {
                                    titleKey: {
                                        $concat: [
                                            "$mediaType",
                                            ":",
                                            { $toString: "$tmdbId" }
                                        ]
                                    },
                                    actorId: "$cast.id"
                                },
                                name: { $first: "$cast.name" },
                                profilePath: { $first: "$cast.profilePath" },
                                order: { $min: "$cast.order" },
                                entryCount: { $sum: 1 }
                            }
                        },
                        {
                            $group: {
                                _id: "$_id.actorId",
                                name: { $first: "$name" },
                                profilePath: { $first: "$profilePath" },
                                order: { $min: "$order" },
                                titleCount: { $sum: 1 },
                                entryCount: { $sum: "$entryCount" }
                            }
                        },
                        {
                            $sort: {
                                titleCount: -1,
                                entryCount: -1,
                                order: 1,
                                name: 1
                            }
                        },
                        { $limit: TOP_ACTORS_LIMIT }
                    ],
                    activeMonths: [
                        {
                            $group: {
                                _id: { $month: "$watchedAt" },
                                entries: { $sum: 1 }
                            }
                        },
                        { $sort: { _id: 1 } }
                    ]
                }
            }
        ]),
        getAvailableYears(userId)
    ])

    const years = new Set(availableYears)

    if (year !== null) {
        years.add(year)
    }

    return assembleYearlyStats(
        year,
        facetResult?.[0] || {},
        Array.from(years).sort((a, b) => b - a)
    )
}

export {
    createDiaryEntryForUser,
    listDiaryEntriesForUser,
    getDiaryEntryForUser,
    updateDiaryEntryForUser,
    deleteDiaryEntryForUser,
    getDiaryStatusForUser,
    getWatchedTitlesForUser,
    getOverallStats,
    getMonthlyStats,
    getYearlyStats
}
