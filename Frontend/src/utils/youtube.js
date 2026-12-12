const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/

export const isValidYouTubeVideoId = (videoId) =>
    typeof videoId === "string" && YOUTUBE_VIDEO_ID_PATTERN.test(videoId)

const isEmbeddableYouTubeVideo = (video) =>
    video?.site === "YouTube" && isValidYouTubeVideoId(video.key)

const trailerRank = (video) => {
    if (video.type === "Trailer" && video.official) return 0
    if (video.type === "Trailer") return 1
    if (video.type === "Teaser" && video.official) return 2
    if (video.type === "Teaser") return 3
    return null
}

export const resolveTrailerVideo = (media) => {
    const trailer = media?.trailer

    if (isEmbeddableYouTubeVideo(trailer)) {
        return trailer
    }

    const videos = Array.isArray(media?.videos) ? media.videos : []
    const candidates = videos
        .filter((video) => (
            isEmbeddableYouTubeVideo(video) && trailerRank(video) !== null
        ))
        .sort((a, b) => trailerRank(a) - trailerRank(b))

    return candidates[0] || null
}

export const getCurrentOrigin = () => {
    if (typeof window === "undefined") return ""
    return window.location?.origin || ""
}

export const buildYouTubeEmbedUrl = (videoId, origin = getCurrentOrigin()) => {
    if (!isValidYouTubeVideoId(videoId)) return null

    const params = new URLSearchParams()

    if (origin) {
        params.set("origin", origin)
    }

    const query = params.toString()

    return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}${query ? `?${query}` : ""}`
}
