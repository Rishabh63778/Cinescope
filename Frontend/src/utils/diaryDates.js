const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

const pad = (value) => String(value).padStart(2, "0")

export const getLocalToday = (now = new Date()) => (
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
)

export const getLocalTimezoneOffsetMinutes = (now = new Date()) => (
    now.getTimezoneOffset()
)

export const parseDateOnly = (value) => {
    if (typeof value !== "string") return null

    const match = DATE_ONLY_PATTERN.exec(value.trim())

    if (!match) return null

    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    const date = new Date(year, month - 1, day)

    date.setFullYear(year)

    if (
        Number.isNaN(date.getTime())
        || date.getFullYear() !== year
        || date.getMonth() !== month - 1
        || date.getDate() !== day
    ) {
        return null
    }

    return { year, month, day }
}

export const isRealDateString = (value) => Boolean(parseDateOnly(value))

export const toWatchedDateInput = (entry, fallback = "") => {
    if (entry?.watchedDate && DATE_ONLY_PATTERN.test(entry.watchedDate)) {
        return entry.watchedDate
    }

    if (typeof entry?.watchedAt === "string") {
        const date = new Date(entry.watchedAt)

        if (!Number.isNaN(date.getTime())) {
            return [
                date.getUTCFullYear(),
                pad(date.getUTCMonth() + 1),
                pad(date.getUTCDate())
            ].join("-")
        }
    }

    return fallback
}

export const validateWatchedDateInput = (value, today = getLocalToday()) => {
    if (!value || !String(value).trim()) {
        return "Choose the date you watched it."
    }

    const normalized = String(value).trim()

    if (!isRealDateString(normalized)) {
        return "Enter a valid calendar date."
    }

    if (normalized > today) {
        return "Watched date cannot be in the future."
    }

    return ""
}

export const formatWatchedDateLocal = (value, options = {}) => {
    const parsed = parseDateOnly(value)

    if (!parsed) return value || "Date unknown"

    const date = new Date(parsed.year, parsed.month - 1, parsed.day)

    return new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        ...options
    }).format(date)
}

export const getReleaseYear = (releaseDate) => {
    const parsed = parseDateOnly(releaseDate)

    return parsed ? String(parsed.year) : null
}
