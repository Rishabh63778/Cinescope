import asynchandler from "../utils/asynchandler.js"
import apiresponse from "../utils/apiresponse.js"
import ApiError from "../utils/apierror.js"
import parseMovieId from "../utils/movieId.js"
import { favourite } from "../models/favourite.models.js"
import { getMediaSummary } from "../services/tmdb.service.js"
import { enrichLibraryEntries } from "../services/library.service.js"
import { invalidateRecommendationCache } from "../services/recommendationCache.service.js"

const MEDIA_TYPES = new Set(["movie", "tv"])

const parseMediaType = (value, fallback = "movie") => {
    if (value === undefined || value === null || value === "") {
        return fallback
    }

    const mediaType = String(value).trim().toLowerCase()

    if (!MEDIA_TYPES.has(mediaType)) {
        throw new ApiError(400, "Media type must be movie or tv")
    }

    return mediaType
}

const parseOptionalMediaType = (value) => {
    if (value === undefined || value === null || value === "") return null

    return parseMediaType(value)
}

const getFavouriteRef = (req) => {
    const mediaType = parseMediaType(
        req.params.mediaType || req.body?.mediaType || req.query.mediaType
    )
    const movieId = parseMovieId(
        req.params.mediaId ?? req.params.movieId ?? req.body?.movieId
    )

    return { mediaType, movieId }
}

const getMediaLabel = (mediaType) => (
    mediaType === "tv" ? "TV show" : "Movie"
)

const getfavourites = asynchandler(async (req, res) => {
    const mediaType = parseOptionalMediaType(
        req.query.type || req.query.mediaType
    )
    const query = { user: req.user._id }

    if (mediaType) {
        query.mediaType = mediaType
    }

    const favourites = await favourite.find(query)
        .sort({ createdAt: -1 })
        .limit(200)

    const items = await enrichLibraryEntries(
        favourites,
        (media, entry) => ({
            ...media,
            favouritedAt: entry.createdAt
        })
    )

    return res.status(200).json(
        new apiresponse(200, items, "Favourites fetched successfully")
    )
})

const addfavourite = asynchandler(async (req, res) => {
    const { mediaType, movieId } = getFavouriteRef(req)
    const media = await getMediaSummary(movieId, mediaType)

    let savedFavourite

    try {
        savedFavourite = await favourite.findOneAndUpdate(
            {
                user: req.user._id,
                mediaType,
                movieId
            },
            {
                $setOnInsert: {
                    user: req.user._id,
                    mediaType,
                    movieId
                }
            },
            {
                upsert: true,
                returnDocument: "after",
                setDefaultsOnInsert: true
            }
        )
    } catch (error) {
        if (error.code === 11000) {
            savedFavourite = await favourite.findOne({
                user: req.user._id,
                mediaType,
                movieId
            })
        } else {
            throw error
        }
    }

    invalidateRecommendationCache(req.user._id)

    return res.status(200).json(
        new apiresponse(
            200,
            {
                ...media,
                mediaType,
                type: mediaType,
                favouritedAt: savedFavourite?.createdAt || new Date()
            },
            `${getMediaLabel(mediaType)} added to favourites`
        )
    )
})

const removefavourite = asynchandler(async (req, res) => {
    const { mediaType, movieId } = getFavouriteRef(req)

    const removed = await favourite.findOneAndDelete({
        user: req.user._id,
        mediaType,
        movieId
    })

    if (!removed) {
        throw new ApiError(
            404,
            `${getMediaLabel(mediaType)} is not in favourites`
        )
    }

    invalidateRecommendationCache(req.user._id)

    return res.status(200).json(
        new apiresponse(
            200,
            { movieId, mediaId: movieId, mediaType },
            `${getMediaLabel(mediaType)} removed from favourites`
        )
    )
})

const checkfavourite = asynchandler(async (req, res) => {
    const { mediaType, movieId } = getFavouriteRef(req)

    const savedFavourite = await favourite.exists({
        user: req.user._id,
        mediaType,
        movieId
    })

    return res.status(200).json(
        new apiresponse(
            200,
            {
                movieId,
                mediaId: movieId,
                mediaType,
                isFavourite: Boolean(savedFavourite)
            },
            "Favourite status fetched successfully"
        )
    )
})

export {
    getfavourites,
    addfavourite,
    removefavourite,
    checkfavourite
}
