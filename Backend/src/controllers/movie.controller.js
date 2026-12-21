import asynchandler from "../utils/asynchandler.js"
import apiresponse from "../utils/apiresponse.js"
import ApiError from "../utils/apierror.js"
import parseMovieId from "../utils/movieId.js"
import parsePage from "../utils/page.js"
import { parseWatchProviderCountry } from "../utils/watchProviders.js"
import {
    MOVIE_CATEGORIES,
    getGenres,
    getLanguages,
    resolveGenreId,
    getMoviesByCategory,
    searchMovies,
    discoverMovies,
    getMovieDetails,
    getWatchProviders
} from "../services/tmdb.service.js"

const MIN_RELEASE_YEAR = 1888
const MAX_RELEASE_YEAR_OFFSET = 5

const parseOptionalYear = (value) => {
    if (value === undefined || value === null || value === "") return null

    const raw = String(value).trim()

    if (!/^\d{4}$/.test(raw)) {
        throw new ApiError(400, "Release year must be a four-digit year")
    }

    const year = Number(raw)
    const maxYear = new Date().getFullYear() + MAX_RELEASE_YEAR_OFFSET

    if (year < MIN_RELEASE_YEAR || year > maxYear) {
        throw new ApiError(
            400,
            `Release year must be between ${MIN_RELEASE_YEAR} and ${maxYear}`
        )
    }

    return year
}

const parseOptionalRating = (value) => {
    if (value === undefined || value === null || value === "") return null

    const rating = Number(value)

    if (!Number.isFinite(rating) || rating < 0 || rating > 10) {
        throw new ApiError(400, "Minimum rating must be between 0 and 10")
    }

    if (rating === 0) return null

    return Number(rating.toFixed(1))
}

const parseOptionalLanguage = (value) => {
    if (value === undefined || value === null || value === "") return null

    const language = String(value).trim().toLowerCase()

    if (!/^[a-z]{2,3}$/.test(language)) {
        throw new ApiError(400, "Language must be a valid ISO 639-1 code")
    }

    return language
}

const parseOptionalSort = (value) => {
    if (typeof value !== "string") return ""

    return value.trim().toLowerCase()
}

const getallmovies = asynchandler(async (req, res) => {
    const page = parsePage(req.query.page)
    const genre = typeof req.query.genre === "string" ? req.query.genre.trim() : ""
    const category = typeof req.query.category === "string" && req.query.category.trim()
        ? req.query.category.trim().toLowerCase()
        : "trending"
    const year = parseOptionalYear(req.query.year)
    const minRating = parseOptionalRating(req.query.minRating)
    const language = parseOptionalLanguage(req.query.language)
    const sortBy = parseOptionalSort(req.query.sortBy)

    if (!MOVIE_CATEGORIES[category]) {
        throw new ApiError(
            400,
            `Invalid category. Use one of: ${Object.keys(MOVIE_CATEGORIES).join(", ")}`
        )
    }

    const hasDiscoverFilters = Boolean(
        genre || year || minRating || language || sortBy
    )

    const movies = hasDiscoverFilters
        ? await discoverMovies({
            category,
            genreId: genre ? await resolveGenreId(genre) : null,
            year,
            minRating,
            language,
            sortBy,
            page
        })
        : await getMoviesByCategory(category, page)

    return res.status(200).json(
        new apiresponse(200, movies, "Movies fetched successfully")
    )
})

const getmovie = asynchandler(async (req, res) => {
    const movieId = parseMovieId(req.params.movieId)
    const movie = await getMovieDetails(movieId)

    return res.status(200).json(
        new apiresponse(200, movie, "Movie found successfully")
    )
})

const getmovieproviders = asynchandler(async (req, res) => {
    const movieId = parseMovieId(req.params.movieId)
    const country = parseWatchProviderCountry(req.query.country)
    const providers = await getWatchProviders("movie", movieId, country)

    return res.status(200).json(
        new apiresponse(200, providers, "Watch providers fetched successfully")
    )
})

const searchmovie = asynchandler(async (req, res) => {
    const query = typeof req.query.query === "string" ? req.query.query.trim() : ""

    if (!query) {
        throw new ApiError(400, "Search query is required")
    }

    const movies = await searchMovies(query, parsePage(req.query.page))

    return res.status(200).json(
        new apiresponse(200, movies, "Movies found")
    )
})

const getgenres = asynchandler(async (req, res) => {
    const genres = await getGenres()

    return res.status(200).json(
        new apiresponse(200, genres, "Genres fetched successfully")
    )
})

const getlanguages = asynchandler(async (req, res) => {
    const languages = await getLanguages()

    return res.status(200).json(
        new apiresponse(200, languages, "Languages fetched successfully")
    )
})

export {
    getallmovies,
    getmovie,
    getmovieproviders,
    searchmovie,
    getgenres,
    getlanguages
}
