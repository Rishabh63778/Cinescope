export const getWatchedEntryKey = (mediaType, tmdbId) => {
    const id = Number(tmdbId)

    if (!Number.isFinite(id)) return ""

    return `${mediaType === "tv" ? "tv" : "movie"}:${id}`
}

export const compareDiaryEntriesAsc = (a, b) => {
    const aTime = Date.parse(a?.watchedAt || "")
    const bTime = Date.parse(b?.watchedAt || "")
    const safeATime = Number.isNaN(aTime) ? 0 : aTime
    const safeBTime = Number.isNaN(bTime) ? 0 : bTime

    if (safeATime !== safeBTime) return safeATime - safeBTime

    return String(a?.id || "").localeCompare(String(b?.id || ""))
}

export const sortDiaryEntriesDesc = (entries = []) => (
    [...entries].sort((a, b) => compareDiaryEntriesAsc(b, a))
)

// Recomputes watch numbers for all entries of one title after a local change.
export const annotateEntriesLocally = (entries = []) => {
    const ascending = [...entries].sort(compareDiaryEntriesAsc)
    const total = ascending.length

    return sortDiaryEntriesDesc(
        ascending.map((entry, index) => ({
            ...entry,
            watchNumber: index + 1,
            isRewatch: index + 1 > 1,
            titleWatchCount: total
        }))
    )
}

export const getWatchBadgeLabel = (entry) => {
    const watchNumber = Number(entry?.watchNumber)

    if (!Number.isFinite(watchNumber) || watchNumber <= 1) {
        return entry?.isRewatch ? "Rewatch" : "First watch"
    }

    return `Rewatch ${watchNumber - 1}`
}

export const getMediaTypeLabel = (mediaType) => (
    mediaType === "tv" ? "TV show" : "Movie"
)
