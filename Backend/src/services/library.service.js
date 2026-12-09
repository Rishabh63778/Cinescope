import { getMediaSummary } from "./tmdb.service.js"

const mapWithConcurrency = async (items, limit, mapper) => {
    const results = new Array(items.length)
    let nextIndex = 0

    const worker = async () => {
        while (nextIndex < items.length) {
            const index = nextIndex
            nextIndex += 1

            try {
                results[index] = await mapper(items[index], index)
            } catch {
                results[index] = null
            }
        }
    }

    const workerCount = Math.min(limit, items.length)

    await Promise.all(
        Array.from({ length: workerCount }, () => worker())
    )

    return results.filter(Boolean)
}

const getEntryMediaType = (entry) => (
    entry?.mediaType === "tv" ? "tv" : "movie"
)

const enrichLibraryEntries = async (entries, buildEntry) => {
    return mapWithConcurrency(entries, 5, async (entry) => {
        const mediaType = getEntryMediaType(entry)

        try {
            const media = await getMediaSummary(entry.movieId, mediaType)

            return buildEntry(
                {
                    ...media,
                    mediaType,
                    type: mediaType
                },
                entry
            )
        } catch {
            return {
                id: entry.movieId,
                movieId: entry.movieId,
                mediaId: entry.movieId,
                mediaType,
                type: mediaType,
                title: mediaType === "tv" ? "Unavailable TV show" : "Unavailable movie",
                unavailable: true,
                ...buildEntry({}, entry)
            }
        }
    })
}

export { enrichLibraryEntries }
