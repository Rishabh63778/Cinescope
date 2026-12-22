import ApiError from "./apierror.js"

const MEDIA_TYPES = new Set(["movie", "tv"])
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const ISO_TIMESTAMP_PATTERN =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(?:Z|([+-])(\d{2}):(\d{2}))$/
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i

const MIN_SUPPORTED_YEAR = 1900
const MAX_SUPPORTED_YEAR = 2100
const MAX_TIMEZONE_OFFSET_MINUTES = 840

export const DEFAULT_PAGE_LIMIT = 20
export const MAX_PAGE_LIMIT = 50

export const MONTHS = Object.freeze([
    { month: 1, label: "January", shortLabel: "Jan" },
    { month: 2, label: "February", shortLabel: "Feb" },
    { month: 3, label: "March", shortLabel: "Mar" },
    { month: 4, label: "April", shortLabel: "Apr" },
    { month: 5, label: "May", shortLabel: "May" },
    { month: 6, label: "June", shortLabel: "Jun" },
    { month: 7, label: "July", shortLabel: "Jul" },
    { month: 8, label: "August", shortLabel: "Aug" },
    { month: 9, label: "September", shortLabel: "Sep" },
    { month: 10, label: "October", shortLabel: "Oct" },
    { month: 11, label: "November", shortLabel: "Nov" },
    { month: 12, label: "December", shortLabel: "Dec" }
])

const pad = (value) => String(value).padStart(2, "0")

export const parseMediaType = (value) => {
    const mediaType = String(value ?? "").trim().toLowerCase()

    if (!MEDIA_TYPES.has(mediaType)) {
        throw new ApiError(400, "Media type must be movie or tv")
    }

    return mediaType
}

export const parseOptionalMediaType = (value) => {
    if (value === undefined || value === null || value === "") return null

    const normalized = String(value).trim().toLowerCase()

    if (normalized === "all") return null

    if (!MEDIA_TYPES.has(normalized)) {
        throw new ApiError(400, "Media type must be movie, tv or all")
    }

    return normalized
}

export const parseTmdbId = (value) => {
    if (!/^\d+$/.test(String(value ?? "").trim())) {
        throw new ApiError(400, "Invalid TMDB id")
    }

    const tmdbId = Number(String(value).trim())

    if (!Number.isSafeInteger(tmdbId) || tmdbId < 1) {
        throw new ApiError(400, "Invalid TMDB id")
    }

    return tmdbId
}

export const parseEntryId = (value) => {
    const entryId = String(value ?? "").trim()

    if (!OBJECT_ID_PATTERN.test(entryId)) {
        throw new ApiError(400, "Invalid diary entry id")
    }

    return entryId.toLowerCase()
}

export const parseTimezoneOffset = (value) => {
    if (value === undefined || value === null || value === "") return 0

    let offset

    if (typeof value === "number") {
        offset = value
    } else if (
        typeof value === "string"
        && /^-?\d+$/.test(value.trim())
    ) {
        offset = Number(value.trim())
    } else {
        throw new ApiError(400, "Invalid timezone offset")
    }

    if (
        !Number.isSafeInteger(offset)
        || Math.abs(offset) > MAX_TIMEZONE_OFFSET_MINUTES
    ) {
        throw new ApiError(400, "Invalid timezone offset")
    }

    return offset
}

export const getLocalDateString = (now, timezoneOffsetMinutes = 0) => {
    // JavaScript's getTimezoneOffset is UTC minus local time in minutes.
    const localTime = new Date(
        now.getTime() - timezoneOffsetMinutes * 60 * 1000
    )

    return [
        localTime.getUTCFullYear(),
        pad(localTime.getUTCMonth() + 1),
        pad(localTime.getUTCDate())
    ].join("-")
}

export const formatWatchedDate = (value) => {
    const date = value instanceof Date ? value : new Date(value)

    if (Number.isNaN(date.getTime())) return null

    return date.toISOString().slice(0, 10)
}

export const parseWatchedAt = (
    value,
    {
        timezoneOffsetMinutes = 0,
        now = new Date()
    } = {}
) => {
    if (value === undefined || value === null || String(value).trim() === "") {
        throw new ApiError(400, "Watched date is required")
    }

    if (typeof value !== "string" && !(value instanceof Date)) {
        throw new ApiError(400, "Invalid watched date")
    }

    const timezoneOffset = parseTimezoneOffset(timezoneOffsetMinutes)
    const raw = value instanceof Date ? value.toISOString() : value.trim()

    const dateOnlyMatch = DATE_ONLY_PATTERN.exec(raw)

    if (dateOnlyMatch) {
        const year = Number(dateOnlyMatch[1])
        const month = Number(dateOnlyMatch[2])
        const day = Number(dateOnlyMatch[3])

        if (year < MIN_SUPPORTED_YEAR || month < 1 || month > 12 || day < 1) {
            throw new ApiError(400, "Invalid watched date")
        }

        // Noon UTC keeps the calendar date stable across common browser
        // timezones while still storing a real UTC instant in MongoDB.
        const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0, 0))

        if (
            date.getUTCFullYear() !== year
            || date.getUTCMonth() !== month - 1
            || date.getUTCDate() !== day
        ) {
            throw new ApiError(400, "Invalid watched date")
        }

        const localToday = getLocalDateString(now, timezoneOffset)

        if (raw > localToday) {
            throw new ApiError(400, "Watched date cannot be in the future")
        }

        return date
    }

    const timestampMatch = ISO_TIMESTAMP_PATTERN.exec(raw)

    if (!timestampMatch) {
        throw new ApiError(400, "Invalid watched date. Use YYYY-MM-DD format")
    }

    const year = Number(timestampMatch[1])
    const month = Number(timestampMatch[2])
    const day = Number(timestampMatch[3])
    const hour = Number(timestampMatch[4])
    const minute = Number(timestampMatch[5])
    const second = Number(timestampMatch[6] || 0)
    const offsetHour = Number(timestampMatch[9] || 0)
    const offsetMinute = Number(timestampMatch[10] || 0)
    const calendarCheck = new Date(Date.UTC(year, month - 1, day))

    if (
        month < 1 || month > 12 || day < 1 || day > 31
        || hour > 23 || minute > 59 || second > 59
        || offsetHour > 23 || offsetMinute > 59
        || Number.isNaN(calendarCheck.getTime())
        || calendarCheck.getUTCFullYear() !== year
        || calendarCheck.getUTCMonth() !== month - 1
        || calendarCheck.getUTCDate() !== day
    ) {
        throw new ApiError(400, "Invalid watched date")
    }

    const date = new Date(raw)

    if (Number.isNaN(date.getTime())) {
        throw new ApiError(400, "Invalid watched date")
    }

    if (date.getTime() > now.getTime()) {
        throw new ApiError(400, "Watched date cannot be in the future")
    }

    return date
}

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

export const parseDiaryFilters = (query = {}) => {
    const mediaType = parseOptionalMediaType(query.type ?? query.mediaType)
    const rawSort = String(query.sort ?? "newest").trim().toLowerCase()

    if (!["newest", "oldest"].includes(rawSort)) {
        throw new ApiError(400, "Sort must be newest or oldest")
    }

    const page = parsePositiveInteger(query.page, {
        name: "page",
        fallback: 1,
        min: 1,
        max: 100000
    })
    const limit = parsePositiveInteger(query.limit, {
        name: "limit",
        fallback: DEFAULT_PAGE_LIMIT,
        min: 1,
        max: MAX_PAGE_LIMIT
    })

    return {
        mediaType,
        sort: rawSort,
        page,
        limit,
        skip: (page - 1) * limit
    }
}

export const parseDiaryYear = (value, { allowAll = false } = {}) => {
    if (value === undefined || value === null || String(value).trim() === "") {
        return new Date().getUTCFullYear()
    }

    const raw = String(value).trim().toLowerCase()

    if (allowAll && raw === "all") return null

    const year = parsePositiveInteger(raw, {
        name: "year",
        fallback: new Date().getUTCFullYear(),
        min: MIN_SUPPORTED_YEAR,
        max: MAX_SUPPORTED_YEAR
    })

    return year
}

export const getUtcYearBounds = (year) => ({
    start: new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0)),
    end: new Date(Date.UTC(year + 1, 0, 1, 0, 0, 0, 0))
})

export const getMonthKey = (year, month) => `${year}-${pad(month)}`

export const getMonthLabel = (month) => (
    MONTHS[month - 1]?.label || `Month ${month}`
)

export const getTitleKey = (mediaType, tmdbId) => `${mediaType}:${tmdbId}`
