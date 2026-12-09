const MOVIE_DETAIL_PATH = /^\/movie\/[^/?#]+\/?(?:\?[^#]*)?$/
const TV_DETAIL_PATH = /^\/tv\/(?!browse(?:\/|$)|genres?(?:\/|$))[^/?#]+\/?(?:\?[^#]*)?$/

export function createPersonLinkState(location, mediaType, title) {
    return {
        from: `${location.pathname}${location.search}`,
        fromType: mediaType,
        fromTitle: title || ""
    }
}

export function getPersonBackTarget(state) {
    if (!state || typeof state.from !== "string") return null

    const { from, fromType, fromTitle } = state

    if (fromType === "movie" && MOVIE_DETAIL_PATH.test(from)) {
        return {
            to: from,
            label: "Back to Movie",
            description: fromTitle
                ? `Back to ${fromTitle}`
                : "Back to the movie"
        }
    }

    if (fromType === "tv" && TV_DETAIL_PATH.test(from)) {
        return {
            to: from,
            label: "Back to Series",
            description: fromTitle
                ? `Back to ${fromTitle}`
                : "Back to the TV series"
        }
    }

    return null
}
