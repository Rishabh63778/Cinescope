import ApiError from "./apierror.js"

const parsePositiveInteger = (value, label) => {
    const raw = String(value ?? "").trim()

    if (!/^\d+$/.test(raw)) {
        throw new ApiError(400, `Invalid ${label}`)
    }

    const number = Number(raw)

    if (!Number.isSafeInteger(number) || number < 1) {
        throw new ApiError(400, `Invalid ${label}`)
    }

    return number
}

const parseTvId = (value) => parsePositiveInteger(value, "TV show id")

const parseSeasonNumber = (value) => {
    const raw = String(value ?? "").trim()

    if (!/^\d+$/.test(raw)) {
        throw new ApiError(400, "Invalid season number")
    }

    const seasonNumber = Number(raw)

    if (!Number.isSafeInteger(seasonNumber) || seasonNumber < 0 || seasonNumber > 100) {
        throw new ApiError(400, "Season number must be between 0 and 100")
    }

    return seasonNumber
}

const parseEpisodeNumber = (value) => {
    const episodeNumber = parsePositiveInteger(value, "episode number")

    if (episodeNumber > 10000) {
        throw new ApiError(400, "Episode number is out of range")
    }

    return episodeNumber
}

export {
    parseTvId,
    parseSeasonNumber,
    parseEpisodeNumber
}
