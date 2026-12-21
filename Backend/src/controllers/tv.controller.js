import asynchandler from "../utils/asynchandler.js"
import apiresponse from "../utils/apiresponse.js"
import ApiError from "../utils/apierror.js"
import parsePage from "../utils/page.js"
import {
    TV_CATEGORIES,
    getTvGenres,
    resolveTvGenreId,
    getTvByCategory,
    getTvByGenre,
    searchTv,
    getTvDetails,
    getTvSeason,
    getTvEpisode,
    getTvCredits,
    getTvRecommendations,
    getTvSimilar,
    getWatchProviders
} from "../services/tmdb.service.js"
import {
    parseTvId,
    parseSeasonNumber,
    parseEpisodeNumber
} from "../utils/tv.js"
import { parseWatchProviderCountry } from "../utils/watchProviders.js"

const validateCategory = (category) => {
    const normalized = String(category || "trending").trim().toLowerCase()

    if (!Object.prototype.hasOwnProperty.call(TV_CATEGORIES, normalized)) {
        throw new ApiError(
            400,
            `Invalid category. Use one of: ${Object.keys(TV_CATEGORIES).join(", ")}`
        )
    }

    return normalized
}

const gettvshows = asynchandler(async (req, res) => {
    const category = validateCategory(req.query.category)
    const page = parsePage(req.query.page)
    const window = category === "trending"
        ? req.query.window
        : undefined

    const shows = await getTvByCategory(category, page, window)

    return res.status(200).json(
        new apiresponse(200, shows, "TV shows fetched successfully")
    )
})

const categoryHandler = (category) => asynchandler(async (req, res) => {
    const shows = await getTvByCategory(
        category,
        parsePage(req.query.page),
        req.query.window
    )

    return res.status(200).json(
        new apiresponse(200, shows, "TV shows fetched successfully")
    )
})

const gettrendingtv = categoryHandler("trending")
const getpopulartv = categoryHandler("popular")
const gettopratedtv = categoryHandler("top_rated")
const getairingtodaytv = categoryHandler("airing_today")
const getontheairtv = categoryHandler("on_the_air")
const getairingtv = categoryHandler("airing")
const getupcomingtv = categoryHandler("upcoming")

const gettvgenres = asynchandler(async (req, res) => {
    const genres = await getTvGenres()

    return res.status(200).json(
        new apiresponse(200, genres, "TV genres fetched successfully")
    )
})

const gettvbygenre = asynchandler(async (req, res) => {
    const genreId = await resolveTvGenreId(req.params.genreId)
    const shows = await getTvByGenre(genreId, parsePage(req.query.page))

    return res.status(200).json(
        new apiresponse(200, shows, "TV shows fetched successfully")
    )
})

const searchtv = asynchandler(async (req, res) => {
    const query = typeof req.query.query === "string" ? req.query.query.trim() : ""

    if (!query) {
        throw new ApiError(400, "Search query is required")
    }

    const shows = await searchTv(query, parsePage(req.query.page))

    return res.status(200).json(
        new apiresponse(200, shows, "TV shows found")
    )
})

const gettv = asynchandler(async (req, res) => {
    const tvId = parseTvId(req.params.tvId)
    const show = await getTvDetails(tvId)

    return res.status(200).json(
        new apiresponse(200, show, "TV show found successfully")
    )
})

const gettvproviders = asynchandler(async (req, res) => {
    const tvId = parseTvId(req.params.tvId)
    const country = parseWatchProviderCountry(req.query.country)
    const providers = await getWatchProviders("tv", tvId, country)

    return res.status(200).json(
        new apiresponse(200, providers, "Watch providers fetched successfully")
    )
})

const gettvcredits = asynchandler(async (req, res) => {
    const tvId = parseTvId(req.params.tvId)
    const credits = await getTvCredits(tvId)

    return res.status(200).json(
        new apiresponse(200, credits, "TV credits fetched successfully")
    )
})

const gettvrecommendations = asynchandler(async (req, res) => {
    const tvId = parseTvId(req.params.tvId)
    const shows = await getTvRecommendations(tvId, parsePage(req.query.page))

    return res.status(200).json(
        new apiresponse(200, shows, "TV recommendations fetched successfully")
    )
})

const gettvsimilar = asynchandler(async (req, res) => {
    const tvId = parseTvId(req.params.tvId)
    const shows = await getTvSimilar(tvId, parsePage(req.query.page))

    return res.status(200).json(
        new apiresponse(200, shows, "Similar TV shows fetched successfully")
    )
})

const gettvseason = asynchandler(async (req, res) => {
    const tvId = parseTvId(req.params.tvId)
    const seasonNumber = parseSeasonNumber(req.params.seasonNumber)
    const season = await getTvSeason(tvId, seasonNumber)

    return res.status(200).json(
        new apiresponse(200, season, "TV season fetched successfully")
    )
})

const gettvepisode = asynchandler(async (req, res) => {
    const tvId = parseTvId(req.params.tvId)
    const seasonNumber = parseSeasonNumber(req.params.seasonNumber)
    const episodeNumber = parseEpisodeNumber(req.params.episodeNumber)
    const episode = await getTvEpisode(tvId, seasonNumber, episodeNumber)

    return res.status(200).json(
        new apiresponse(200, episode, "TV episode fetched successfully")
    )
})

export {
    gettvshows,
    gettrendingtv,
    getpopulartv,
    gettopratedtv,
    getairingtodaytv,
    getontheairtv,
    getairingtv,
    getupcomingtv,
    gettvgenres,
    gettvbygenre,
    searchtv,
    gettv,
    gettvproviders,
    gettvcredits,
    gettvrecommendations,
    gettvsimilar,
    gettvseason,
    gettvepisode
}
