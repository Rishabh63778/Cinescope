import asynchandler from "../utils/asynchandler.js"
import apiresponse from "../utils/apiresponse.js"
import {
    parseDiaryFilters,
    parseDiaryYear,
    parseEntryId,
    parseMediaType,
    parseTimezoneOffset,
    parseTmdbId,
    parseWatchedAt
} from "../utils/diary.js"
import {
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
} from "../services/diary.service.js"
import { invalidateRecommendationCache } from "../services/recommendationCache.service.js"

const getMediaLabel = (mediaType) => (
    mediaType === "tv" ? "TV show" : "Movie"
)

const getMediaRef = (source = {}) => ({
    mediaType: parseMediaType(source.mediaType ?? source.type ?? "movie"),
    tmdbId: parseTmdbId(source.tmdbId ?? source.movieId ?? source.mediaId)
})

const getWatchedAtFromRequest = (req) => parseWatchedAt(
    req.body?.watchedAt ?? req.body?.watchedDate,
    {
        timezoneOffsetMinutes: parseTimezoneOffset(
            req.body?.timezoneOffsetMinutes
            ?? req.query?.timezoneOffsetMinutes
        )
    }
)

const createDiaryEntry = asynchandler(async (req, res) => {
    const { mediaType, tmdbId } = getMediaRef(req.body)
    const watchedAt = getWatchedAtFromRequest(req)

    const entry = await createDiaryEntryForUser({
        userId: req.user._id,
        mediaType,
        tmdbId,
        watchedAt
    })

    invalidateRecommendationCache(req.user._id)

    return res.status(201).json(
        new apiresponse(
            201,
            entry,
            `${getMediaLabel(mediaType)} added to diary`
        )
    )
})

const getDiaryEntries = asynchandler(async (req, res) => {
    const filters = parseDiaryFilters(req.query)
    const data = await listDiaryEntriesForUser(req.user._id, filters)

    return res.status(200).json(
        new apiresponse(200, data, "Diary entries fetched successfully")
    )
})

const getDiaryStats = asynchandler(async (req, res) => {
    const data = await getOverallStats(req.user._id)

    return res.status(200).json(
        new apiresponse(200, data, "Diary statistics fetched successfully")
    )
})

const getDiaryMonthlyStats = asynchandler(async (req, res) => {
    const year = parseDiaryYear(req.query.year)
    const data = await getMonthlyStats(req.user._id, year)

    return res.status(200).json(
        new apiresponse(200, data, "Monthly diary statistics fetched successfully")
    )
})

const getDiaryYearlyStats = asynchandler(async (req, res) => {
    const year = parseDiaryYear(req.query.year, { allowAll: true })
    const data = await getYearlyStats(req.user._id, year)

    return res.status(200).json(
        new apiresponse(200, data, "Yearly diary statistics fetched successfully")
    )
})

const getWatchedTitles = asynchandler(async (req, res) => {
    const data = await getWatchedTitlesForUser(req.user._id)

    return res.status(200).json(
        new apiresponse(200, data, "Watched titles fetched successfully")
    )
})

const getDiaryStatus = asynchandler(async (req, res) => {
    const mediaType = parseMediaType(req.query.mediaType ?? req.query.type)
    const tmdbId = parseTmdbId(
        req.query.tmdbId ?? req.query.movieId ?? req.query.mediaId
    )
    const data = await getDiaryStatusForUser(req.user._id, mediaType, tmdbId)

    return res.status(200).json(
        new apiresponse(200, data, "Diary status fetched successfully")
    )
})

const getDiaryEntry = asynchandler(async (req, res) => {
    const entryId = parseEntryId(req.params.entryId)
    const entry = await getDiaryEntryForUser(req.user._id, entryId)

    return res.status(200).json(
        new apiresponse(200, entry, "Diary entry fetched successfully")
    )
})

const updateDiaryEntry = asynchandler(async (req, res) => {
    const entryId = parseEntryId(req.params.entryId)
    const watchedAt = getWatchedAtFromRequest(req)
    const entry = await updateDiaryEntryForUser(
        req.user._id,
        entryId,
        watchedAt
    )

    invalidateRecommendationCache(req.user._id)

    return res.status(200).json(
        new apiresponse(
            200,
            entry,
            `${getMediaLabel(entry.mediaType)} diary entry updated`
        )
    )
})

const deleteDiaryEntry = asynchandler(async (req, res) => {
    const entryId = parseEntryId(req.params.entryId)
    const result = await deleteDiaryEntryForUser(req.user._id, entryId)

    invalidateRecommendationCache(req.user._id)

    return res.status(200).json(
        new apiresponse(
            200,
            result,
            `${getMediaLabel(result.mediaType)} diary entry deleted`
        )
    )
})

export {
    createDiaryEntry,
    getDiaryEntries,
    getDiaryStats,
    getDiaryMonthlyStats,
    getDiaryYearlyStats,
    getWatchedTitles,
    getDiaryStatus,
    getDiaryEntry,
    updateDiaryEntry,
    deleteDiaryEntry
}
