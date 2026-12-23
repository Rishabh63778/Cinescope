import asynchandler from "../utils/asynchandler.js"
import apiresponse from "../utils/apiresponse.js"
import { parseRecommendationFilters } from "../utils/recommendationParams.js"
import { recommendationService } from "../services/recommendation.service.js"

const createRecommendationHandler = (method, message) => asynchandler(async (req, res) => {
    const filters = parseRecommendationFilters(req.query)
    const data = await recommendationService[method](req.user._id, filters)

    return res.status(200).json(new apiresponse(200, data, message))
})

const getRecommended = createRecommendationHandler(
    "getRecommended",
    "Recommendations fetched successfully"
)

const getBecauseYouWatched = createRecommendationHandler(
    "getBecauseYouWatched",
    "Because-you-watched recommendations fetched successfully"
)

const getSimilarToFavourites = createRecommendationHandler(
    "getSimilarToFavourites",
    "Favourites recommendations fetched successfully"
)

const getPreferredGenres = createRecommendationHandler(
    "getPreferredGenres",
    "Genre recommendations fetched successfully"
)

const getDiscoverActors = createRecommendationHandler(
    "getDiscoverActors",
    "Actor recommendations fetched successfully"
)

export {
    getRecommended,
    getBecauseYouWatched,
    getSimilarToFavourites,
    getPreferredGenres,
    getDiscoverActors
}
