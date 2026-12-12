export const COLLECTION_SORT_OPTIONS = [
    { value: "collection", label: "Collection order" },
    { value: "release-asc", label: "Release date (oldest first)" },
    { value: "release-desc", label: "Release date (newest first)" },
    { value: "rating-desc", label: "Rating (highest first)" }
]

const getReleaseTime = (movie) => {
    if (!movie?.releaseDate) return null

    const time = Date.parse(`${movie.releaseDate}T00:00:00Z`)

    return Number.isFinite(time) ? time : null
}

const compareReleaseDates = (a, b, direction) => {
    const aTime = getReleaseTime(a)
    const bTime = getReleaseTime(b)

    if (aTime === null && bTime === null) return 0
    if (aTime === null) return 1
    if (bTime === null) return -1

    return direction * (aTime - bTime)
}

export const sortCollectionMovies = (movies = [], sortBy = "collection") => {
    const list = Array.isArray(movies) ? [...movies] : []

    if (sortBy === "release-asc") {
        return list.sort((a, b) => compareReleaseDates(a, b, 1))
    }

    if (sortBy === "release-desc") {
        return list.sort((a, b) => compareReleaseDates(a, b, -1))
    }

    if (sortBy === "rating-desc") {
        return list.sort((a, b) => {
            const aRating = Number(a?.rating) || 0
            const bRating = Number(b?.rating) || 0

            if (aRating === 0 && bRating === 0) return 0
            if (aRating === 0) return 1
            if (bRating === 0) return -1

            return bRating - aRating
        })
    }

    // "collection" intentionally leaves TMDB's canonical ordering intact.
    return list
}
