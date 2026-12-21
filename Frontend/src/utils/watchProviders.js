export const WATCH_PROVIDER_CATEGORIES = Object.freeze([
    Object.freeze({
        key: "stream",
        label: "Stream",
        description: "Included with a subscription"
    }),
    Object.freeze({
        key: "rent",
        label: "Rent",
        description: "Rent digitally"
    }),
    Object.freeze({
        key: "buy",
        label: "Buy",
        description: "Buy to own"
    })
])

export const WATCH_PROVIDER_ATTRIBUTION = "Streaming availability powered by JustWatch."

export const getWatchProvidersEndpoint = (mediaType, mediaId) => {
    if (mediaType !== "movie" && mediaType !== "tv") {
        throw new Error("Unsupported media type for watch providers")
    }

    const id = Number(mediaId)

    if (!Number.isSafeInteger(id) || id < 1) {
        throw new Error("Invalid media id for watch providers")
    }

    return mediaType === "tv"
        ? `/tv/${id}/watch-providers`
        : `/movies/${id}/watch-providers`
}
