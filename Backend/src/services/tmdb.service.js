import ApiError from "../utils/apierror.js"
import {
    DEFAULT_WATCH_PROVIDER_COUNTRY,
    getWatchProviderCountry,
    parseWatchProviderCountry
} from "../utils/watchProviders.js"
import { getAwardsForWikidataId } from "./awards.service.js"

const TMDB_API_BASE = (process.env.TMDB_BASE_URL || "https://api.themoviedb.org/3").replace(/\/$/, "")
const TMDB_IMAGE_BASE = (process.env.TMDB_IMAGE_BASE_URL || "https://image.tmdb.org/t/p/").replace(/\/?$/, "/")
const TMDB_LANGUAGE = process.env.TMDB_LANGUAGE || "en-US"
const REQUEST_TIMEOUT_MS = 10000

const LIST_TTL_MS = 5 * 60 * 1000
const DETAIL_TTL_MS = 5 * 60 * 1000
const GENRE_TTL_MS = 24 * 60 * 60 * 1000
// Provider availability changes slowly. A longer TTL keeps country switching
// instant and protects the TMDB quota without serving stale data for long.
const WATCH_PROVIDER_TTL_MS = 6 * 60 * 60 * 1000
const MAX_CACHE_ENTRIES = 250

const WATCH_PROVIDER_ATTRIBUTION = "Streaming availability powered by JustWatch."

const WATCH_PROVIDER_CATEGORIES = {
    stream: "flatrate",
    rent: "rent",
    buy: "buy"
}

const MOVIE_CATEGORIES = {
    trending: "/trending/movie/week",
    popular: "/movie/popular",
    top_rated: "/movie/top_rated",
    upcoming: "/movie/upcoming",
    now_playing: "/movie/now_playing"
}

const TV_TRENDING_ENDPOINTS = {
    day: "/trending/tv/day",
    week: "/trending/tv/week"
}

const TV_CATEGORIES = {
    trending: "/trending/tv/week",
    popular: "/tv/popular",
    top_rated: "/tv/top_rated",
    airing_today: "/tv/airing_today",
    on_the_air: "/tv/on_the_air",
    airing: null,
    upcoming: null
}

const TV_DISCOVER_SORTS = {
    popularity: "popularity.desc",
    rating: "vote_average.desc",
    first_air_date: "first_air_date.desc",
    "popularity.desc": "popularity.desc",
    "vote_average.desc": "vote_average.desc",
    "first_air_date.desc": "first_air_date.desc",
    "first_air_date.asc": "first_air_date.asc"
}

const SORT_BY_OPTIONS = {
    popularity: "popularity.desc",
    rating: "vote_average.desc",
    release_date: "primary_release_date.desc",
    "popularity.desc": "popularity.desc",
    "vote_average.desc": "vote_average.desc",
    "primary_release_date.desc": "primary_release_date.desc"
}

const RATING_SORT_MIN_VOTES = 100
const RATING_FILTER_MIN_VOTES = 25
const NOW_PLAYING_WINDOW_DAYS = 45

const responseCache = new Map()
const pendingRequests = new Map()
let genreCache = null
let tvGenreCache = null
let languageCache = null

const getAccessToken = () => {
    const token = process.env.TMDB_ACCESS_TOKEN

    if (!token) {
        throw new ApiError(500, "TMDB access token is not configured")
    }

    return token
}

const getCached = (key) => {
    const entry = responseCache.get(key)

    if (!entry) return null

    if (entry.expiresAt <= Date.now()) {
        responseCache.delete(key)
        return null
    }

    return entry.value
}

const setCached = (key, value, ttl) => {
    if (responseCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = responseCache.keys().next().value
        if (oldestKey) responseCache.delete(oldestKey)
    }

    responseCache.set(key, {
        value,
        expiresAt: Date.now() + ttl
    })
}

const buildQuery = (params = {}) => {
    const query = new URLSearchParams()

    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            query.set(key, String(value))
        }
    })

    return query.toString()
}

const requestTmdb = async (path, params = {}, ttl = LIST_TTL_MS) => {
    const query = buildQuery({
        ...params,
        language: params.language || TMDB_LANGUAGE
    })

    const cacheKey = `${path}?${query}`
    const cached = getCached(cacheKey)

    if (cached) return cached

    // React StrictMode and parallel page loads can request the same TMDB
    // resource at once. Share the in-flight promise instead of duplicating it.
    const pending = pendingRequests.get(cacheKey)

    if (pending) return pending

    const request = (async () => {
        const accessToken = getAccessToken()
        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

        let response

        try {
            response = await fetch(`${TMDB_API_BASE}${path}?${query}`, {
                headers: {
                    Accept: "application/json",
                    Authorization: `Bearer ${accessToken}`
                },
                signal: controller.signal
            })
        } catch (error) {
            if (error instanceof ApiError) {
                throw error
            }

            if (error.name === "AbortError") {
                throw new ApiError(504, "TMDB request timed out")
            }

            throw new ApiError(502, "Unable to connect to TMDB")
        } finally {
            clearTimeout(timeout)
        }

        let payload = null

        try {
            payload = await response.json()
        } catch {
            payload = null
        }

        if (!response.ok) {
            if (response.status === 404) {
                throw new ApiError(404, "Requested TMDB resource not found")
            }

            if (response.status === 401) {
                throw new ApiError(502, "TMDB authentication failed. Check TMDB_ACCESS_TOKEN")
            }

            if (response.status === 429) {
                throw new ApiError(503, "TMDB rate limit reached. Please try again shortly")
            }

            throw new ApiError(
                response.status >= 500 ? 502 : response.status,
                payload?.status_message || `TMDB request failed with status ${response.status}`
            )
        }

        if (!payload) {
            throw new ApiError(502, "TMDB returned an invalid response")
        }

        setCached(cacheKey, payload, ttl)

        return payload
    })()

    pendingRequests.set(cacheKey, request)

    try {
        return await request
    } finally {
        pendingRequests.delete(cacheKey)
    }
}

const getImage = (path, size) => {
    if (!path) return null

    return {
        path,
        url: `${TMDB_IMAGE_BASE}${size}${path}`
    }
}

const getYear = (releaseDate) => {
    if (!releaseDate) return null

    const year = Number(releaseDate.slice(0, 4))

    return Number.isFinite(year) ? year : null
}

const toDateString = (date) => date.toISOString().slice(0, 10)

const getToday = () => toDateString(new Date())

const getDaysAgo = (days) => {
    const date = new Date()
    date.setDate(date.getDate() - days)

    return toDateString(date)
}

const getRating = (rating) => {
    const numeric = Number(rating)

    if (!Number.isFinite(numeric)) return 0

    return Number(numeric.toFixed(1))
}

const normalizeMovie = (raw = {}, genreMap = new Map()) => {
    const rawGenres = Array.isArray(raw.genres) ? raw.genres : null
    const genreIds = Array.isArray(raw.genre_ids)
        ? raw.genre_ids
        : (rawGenres || []).map((genre) => genre.id)

    const genres = rawGenres?.length
        ? rawGenres
            .filter((genre) => genre?.id && genre?.name)
            .map((genre) => ({ id: genre.id, name: genre.name }))
        : genreIds
            .map((id) => ({ id, name: genreMap.get(id) }))
            .filter((genre) => genre.name)

    const poster = getImage(raw.poster_path, "w500")
    const backdrop = getImage(raw.backdrop_path, "w1280")

    return {
        id: raw.id,
        title: raw.title || raw.original_title || "Untitled",
        originalTitle: raw.original_title || null,
        description: raw.overview || "No description available.",
        overview: raw.overview || "",
        poster,
        backdrop,
        posterUrl: poster?.url || null,
        backdropUrl: backdrop?.url || null,
        releaseDate: raw.release_date || null,
        year: getYear(raw.release_date),
        rating: getRating(raw.vote_average),
        voteCount: raw.vote_count || 0,
        popularity: raw.popularity ?? null,
        originalLanguage: raw.original_language || null,
        adult: Boolean(raw.adult),
        genreIds,
        genres,
        genre: genres.map((genre) => genre.name),
        type: "movie"
    }
}

const normalizeTv = (raw = {}, genreMap = new Map()) => {
    const rawGenres = Array.isArray(raw.genres) ? raw.genres : null
    const genreIds = Array.isArray(raw.genre_ids)
        ? raw.genre_ids
        : (rawGenres || [])
            .map((genre) => genre?.id)
            .filter(Boolean)

    const genres = rawGenres?.length
        ? rawGenres
            .filter((genre) => genre?.id && genre?.name)
            .map((genre) => ({ id: genre.id, name: genre.name }))
        : genreIds
            .map((id) => ({ id, name: genreMap.get(id) }))
            .filter((genre) => genre.name)

    const poster = getImage(raw.poster_path, "w500")
    const backdrop = getImage(raw.backdrop_path, "w1280")
    const firstAirDate = raw.first_air_date || null

    return {
        id: raw.id,
        title: raw.name || raw.original_name || "Untitled",
        name: raw.name || null,
        originalTitle: raw.original_name || null,
        originalName: raw.original_name || null,
        description: raw.overview || "No description available.",
        overview: raw.overview || "",
        poster,
        backdrop,
        posterUrl: poster?.url || null,
        backdropUrl: backdrop?.url || null,
        releaseDate: firstAirDate,
        firstAirDate,
        year: getYear(firstAirDate),
        lastAirDate: raw.last_air_date || null,
        rating: getRating(raw.vote_average),
        voteCount: raw.vote_count || 0,
        popularity: raw.popularity ?? null,
        originalLanguage: raw.original_language || null,
        originCountry: Array.isArray(raw.origin_country) ? raw.origin_country : [],
        adult: Boolean(raw.adult),
        status: raw.status || null,
        type: "tv",
        mediaType: "tv",
        numberOfSeasons: raw.number_of_seasons ?? null,
        numberOfEpisodes: raw.number_of_episodes ?? null,
        episodeRunTime: Array.isArray(raw.episode_run_time)
            ? raw.episode_run_time.filter((minutes) => Number.isFinite(minutes))
            : [],
        inProduction: Boolean(raw.in_production),
        genreIds,
        genres,
        genre: genres.map((genre) => genre.name)
    }
}

const normalizeTvList = (payload = {}, genreMap = new Map()) => ({
    results: Array.isArray(payload.results)
        ? payload.results.map((show) => normalizeTv(show, genreMap))
        : [],
    page: payload.page || 1,
    totalPages: Math.min(payload.total_pages || 0, 500),
    totalResults: payload.total_results || 0
})

const normalizeList = (payload = {}, genreMap = new Map()) => ({
    results: Array.isArray(payload.results)
        ? payload.results.map((movie) => normalizeMovie(movie, genreMap))
        : [],
    page: payload.page || 1,
    totalPages: Math.min(payload.total_pages || 0, 500),
    totalResults: payload.total_results || 0
})

const normalizeCollectionPart = (raw = {}) => {
    const poster = getImage(raw.poster_path, "w342")

    return {
        id: raw.id,
        title: raw.title || raw.original_title || "Untitled",
        originalTitle: raw.original_title || null,
        overview: raw.overview || "",
        releaseDate: raw.release_date || null,
        year: getYear(raw.release_date),
        rating: getRating(raw.vote_average),
        voteCount: raw.vote_count || 0,
        poster,
        posterUrl: poster?.url || null,
        type: "movie"
    }
}

const normalizeCollection = (raw = {}, fallback = {}) => {
    const poster = getImage(raw.poster_path || fallback.poster_path, "w500")
    const backdrop = getImage(raw.backdrop_path || fallback.backdrop_path, "w1280")
    // TMDB controls the canonical collection order. Keep it untouched so the
    // details page can present the saga in the same order as the source, while
    // date-range metadata is derived from a separate sorted copy.
    const parts = (Array.isArray(raw.parts) ? raw.parts : [])
        .filter((part) => part?.id)
        .map(normalizeCollectionPart)

    const datedParts = parts
        .filter((part) => part.releaseDate)
        .sort((a, b) => a.releaseDate.localeCompare(b.releaseDate))
    const collectionId = raw.id || fallback.id || null

    return {
        id: collectionId,
        name: raw.name || fallback.name || null,
        overview: raw.overview || "",
        poster,
        backdrop,
        posterUrl: poster?.url || null,
        backdropUrl: backdrop?.url || null,
        parts,
        movieCount: parts.length,
        firstReleaseDate: datedParts[0]?.releaseDate || null,
        lastReleaseDate: datedParts[datedParts.length - 1]?.releaseDate || null,
        tmdbUrl: collectionId
            ? `https://www.themoviedb.org/collection/${collectionId}`
            : null,
        type: "collection"
    }
}

const getGenreMap = async () => {
    if (genreCache && genreCache.expiresAt > Date.now()) {
        return genreCache.data
    }

    const payload = await requestTmdb("/genre/movie/list", {}, GENRE_TTL_MS)
    const map = new Map(
        (payload.genres || [])
            .filter((genre) => genre?.id && genre?.name)
            .map((genre) => [genre.id, genre.name])
    )

    genreCache = {
        data: map,
        expiresAt: Date.now() + GENRE_TTL_MS
    }

    return map
}

const getTvGenreMap = async () => {
    if (tvGenreCache && tvGenreCache.expiresAt > Date.now()) {
        return tvGenreCache.data
    }

    const payload = await requestTmdb("/genre/tv/list", {}, GENRE_TTL_MS)
    const map = new Map(
        (payload.genres || [])
            .filter((genre) => genre?.id && genre?.name)
            .map((genre) => [genre.id, genre.name])
    )

    tvGenreCache = {
        data: map,
        expiresAt: Date.now() + GENRE_TTL_MS
    }

    return map
}

const getGenres = async () => {
    const genreMap = await getGenreMap()

    return Array.from(genreMap.entries()).map(([id, name]) => ({ id, name }))
}

const getTvGenres = async () => {
    const genreMap = await getTvGenreMap()

    return Array.from(genreMap.entries()).map(([id, name]) => ({ id, name }))
}

const getLanguages = async () => {
    if (languageCache && languageCache.expiresAt > Date.now()) {
        return languageCache.data
    }

    const payload = await requestTmdb("/configuration/languages", {}, GENRE_TTL_MS)
    const seen = new Set()

    const languages = (Array.isArray(payload) ? payload : [])
        .filter((language) => {
            const code = language?.iso_639_1

            if (!code || !/^[a-z]{2,3}$/i.test(code) || seen.has(code)) {
                return false
            }

            seen.add(code)
            return true
        })
        .map((language) => ({
            code: language.iso_639_1.toLowerCase(),
            name: language.english_name || language.name
        }))
        .filter((language) => language.name)
        .sort((a, b) => a.name.localeCompare(b.name))

    languageCache = {
        data: languages,
        expiresAt: Date.now() + GENRE_TTL_MS
    }

    return languages
}

const resolveGenreId = async (genre) => {
    const value = String(genre || "").trim()

    if (!value) {
        throw new ApiError(400, "Genre is required")
    }

    const genres = await getGenres()

    if (/^\d+$/.test(value)) {
        const numericId = Number(value)
        const matchingGenre = genres.find((item) => item.id === numericId)

        if (!matchingGenre) {
            throw new ApiError(400, `Unknown genre: ${value}`)
        }

        return numericId
    }

    const matchingGenre = genres.find(
        (item) => item.name.toLowerCase() === value.toLowerCase()
    )

    if (!matchingGenre) {
        throw new ApiError(400, `Unknown genre: ${value}`)
    }

    return matchingGenre.id
}

const resolveTvGenreId = async (genre) => {
    const value = String(genre || "").trim()

    if (!value) {
        throw new ApiError(400, "TV genre is required")
    }

    const genres = await getTvGenres()

    if (/^\d+$/.test(value)) {
        const numericId = Number(value)
        const matchingGenre = genres.find((item) => item.id === numericId)

        if (!matchingGenre) {
            throw new ApiError(400, `Unknown TV genre: ${value}`)
        }

        return numericId
    }

    const matchingGenre = genres.find(
        (item) => item.name.toLowerCase() === value.toLowerCase()
    )

    if (!matchingGenre) {
        throw new ApiError(400, `Unknown TV genre: ${value}`)
    }

    return matchingGenre.id
}

const getMoviesByCategory = async (category, page) => {
    const endpoint = MOVIE_CATEGORIES[category]

    if (!endpoint) {
        throw new ApiError(
            400,
            `Invalid category. Use one of: ${Object.keys(MOVIE_CATEGORIES).join(", ")}`
        )
    }

    const [payload, genreMap] = await Promise.all([
        requestTmdb(endpoint, { page }, LIST_TTL_MS),
        getGenreMap()
    ])

    return {
        ...normalizeList(payload, genreMap),
        category
    }
}

const searchMovies = async (query, page) => {
    const cleanQuery = String(query || "").trim()

    if (!cleanQuery) {
        throw new ApiError(400, "Search query is required")
    }

    const [payload, genreMap] = await Promise.all([
        requestTmdb(
            "/search/movie",
            {
                query: cleanQuery,
                page,
                include_adult: false
            },
            LIST_TTL_MS
        ),
        getGenreMap()
    ])

    return {
        ...normalizeList(payload, genreMap),
        query: cleanQuery
    }
}

const normalizeTvWindow = (value) => {
    const window = String(value || "week").trim().toLowerCase()

    if (!TV_TRENDING_ENDPOINTS[window]) {
        throw new ApiError(400, "Trending window must be day or week")
    }

    return window
}

const discoverTv = async ({
    category,
    genreId,
    year,
    minRating,
    language,
    sortBy,
    withStatus,
    airDateGte,
    airDateLte,
    voteCountMin,
    page
} = {}) => {
    const resolvedSort = TV_DISCOVER_SORTS[sortBy || "popularity"] || TV_DISCOVER_SORTS.popularity
    const params = {
        sort_by: resolvedSort,
        include_adult: false,
        page
    }

    if (genreId) params.with_genres = genreId
    if (year) params.first_air_date_year = year
    if (language) params.with_original_language = language
    if (withStatus !== undefined) params.with_status = withStatus
    if (airDateGte) params["first_air_date.gte"] = airDateGte
    if (airDateLte) params["first_air_date.lte"] = airDateLte

    if (minRating) {
        params["vote_average.gte"] = minRating
        params["vote_count.gte"] = RATING_FILTER_MIN_VOTES
    }

    if (voteCountMin) {
        params["vote_count.gte"] = voteCountMin
    }

    if (resolvedSort === TV_DISCOVER_SORTS.rating && !params["vote_count.gte"]) {
        params["vote_count.gte"] = RATING_SORT_MIN_VOTES
    }

    const [payload, genreMap] = await Promise.all([
        requestTmdb("/discover/tv", params, LIST_TTL_MS),
        getTvGenreMap()
    ])

    return {
        ...normalizeTvList(payload, genreMap),
        category: category || null,
        filters: {
            genreId: genreId || null,
            year: year || null,
            minRating: minRating || null,
            language: language || null,
            sortBy: resolvedSort
        }
    }
}

const getTvByCategory = async (category, page, window = "week") => {
    if (!Object.prototype.hasOwnProperty.call(TV_CATEGORIES, category)) {
        throw new ApiError(
            400,
            `Invalid TV category. Use one of: ${Object.keys(TV_CATEGORIES).join(", ")}`
        )
    }

    if (category === "airing") {
        return discoverTv({
            category,
            sortBy: "popularity",
            withStatus: "0",
            airDateLte: getToday(),
            page
        })
    }

    if (category === "upcoming") {
        return discoverTv({
            category,
            sortBy: "first_air_date.asc",
            airDateGte: getToday(),
            page
        })
    }

    const endpoint = category === "trending"
        ? TV_TRENDING_ENDPOINTS[normalizeTvWindow(window)]
        : TV_CATEGORIES[category]

    const [payload, genreMap] = await Promise.all([
        requestTmdb(endpoint, { page }, LIST_TTL_MS),
        getTvGenreMap()
    ])

    return {
        ...normalizeTvList(payload, genreMap),
        category
    }
}

const getTvByGenre = async (genreId, page) => {
    return discoverTv({
        genreId,
        sortBy: "rating",
        voteCountMin: RATING_FILTER_MIN_VOTES,
        page
    })
}

const searchTv = async (query, page) => {
    const cleanQuery = String(query || "").trim()

    if (!cleanQuery) {
        throw new ApiError(400, "Search query is required")
    }

    const [payload, genreMap] = await Promise.all([
        requestTmdb(
            "/search/tv",
            {
                query: cleanQuery,
                page,
                include_adult: false
            },
            LIST_TTL_MS
        ),
        getTvGenreMap()
    ])

    return {
        ...normalizeTvList(payload, genreMap),
        query: cleanQuery
    }
}

const resolveSortBy = (sortBy, category) => {
    const requested = String(sortBy || "").trim()

    if (!requested) {
        return category === "top_rated"
            ? SORT_BY_OPTIONS.rating
            : SORT_BY_OPTIONS.popularity
    }

    const resolved = SORT_BY_OPTIONS[requested]

    if (!resolved) {
        throw new ApiError(
            400,
            "Invalid sort option. Use popularity, rating or release_date"
        )
    }

    return resolved
}

const getCategoryReleaseConstraints = (category) => {
    if (category === "upcoming") {
        return {
            "primary_release_date.gte": getToday()
        }
    }

    if (category === "now_playing") {
        return {
            "primary_release_date.gte": getDaysAgo(NOW_PLAYING_WINDOW_DAYS),
            "primary_release_date.lte": getToday()
        }
    }

    return {}
}

const discoverMovies = async ({
    category,
    genreId,
    year,
    minRating,
    language,
    sortBy,
    page
} = {}) => {
    const resolvedSort = resolveSortBy(sortBy, category)
    const params = {
        sort_by: resolvedSort,
        include_adult: false,
        include_video: false,
        page
    }

    if (genreId) {
        params.with_genres = genreId
    }

    if (year) {
        params.primary_release_year = year
    }

    if (language) {
        params.with_original_language = language
    }

    if (minRating) {
        params["vote_average.gte"] = minRating
    }

    // Keep category pages meaningful when the user combines them with filters.
    // An explicit year filter replaces the category's release-date window.
    if (!year) {
        Object.assign(params, getCategoryReleaseConstraints(category))
    }

    if (resolvedSort === SORT_BY_OPTIONS.rating) {
        params["vote_count.gte"] = RATING_SORT_MIN_VOTES
    } else if (minRating) {
        params["vote_count.gte"] = RATING_FILTER_MIN_VOTES
    }

    const [payload, genreMap] = await Promise.all([
        requestTmdb("/discover/movie", params, LIST_TTL_MS),
        getGenreMap()
    ])

    return {
        ...normalizeList(payload, genreMap),
        category: category || null,
        filters: {
            genreId: genreId || null,
            year: year || null,
            minRating: minRating || null,
            language: language || null,
            sortBy: resolvedSort
        },
        ranked: resolvedSort === SORT_BY_OPTIONS.rating
    }
}

const discoverMoviesByGenre = async (genreId, page) => {
    return discoverMovies({
        genreId,
        sortBy: "rating",
        page
    })
}

const normalizePersonSummary = (raw = {}) => {
    const profile = getImage(raw.profile_path, "w185")

    const knownFor = (Array.isArray(raw.known_for) ? raw.known_for : [])
        .filter((item) => item?.id)
        .map((item) => {
            const isTv = item.media_type === "tv" || (!item.title && Boolean(item.name))
            const poster = getImage(item.poster_path, "w185")

            return {
                id: item.id,
                title: item.title || item.name || "Untitled",
                year: getYear(item.release_date || item.first_air_date),
                type: isTv ? "tv" : "movie",
                poster,
                posterUrl: poster?.url || null,
                rating: getRating(item.vote_average)
            }
        })

    return {
        id: raw.id,
        name: raw.name || "Unknown person",
        profile,
        profileUrl: profile?.url || null,
        knownForDepartment: raw.known_for_department || null,
        popularity: raw.popularity ?? null,
        adult: Boolean(raw.adult),
        knownFor,
        knownForText: knownFor
            .slice(0, 3)
            .map((item) => item.title)
            .join(", "),
        type: "person"
    }
}

const searchMulti = async (query, page) => {
    const cleanQuery = String(query || "").trim()

    if (!cleanQuery) {
        throw new ApiError(400, "Search query is required")
    }

    const [payload, movieGenreMap, tvGenreMap] = await Promise.all([
        requestTmdb(
            "/search/multi",
            {
                query: cleanQuery,
                page,
                include_adult: false
            },
            LIST_TTL_MS
        ),
        getGenreMap().catch(() => new Map()),
        getTvGenreMap().catch(() => new Map())
    ])

    const movies = []
    const tv = []
    const people = []
    const results = []

    ;(payload.results || []).forEach((item) => {
        if (item.media_type === "movie") {
            const normalized = normalizeMovie(item, movieGenreMap)
            movies.push(normalized)
            results.push(normalized)
            return
        }

        if (item.media_type === "tv") {
            const normalized = normalizeTv(item, tvGenreMap)
            tv.push(normalized)
            results.push(normalized)
            return
        }

        if (item.media_type === "person") {
            const normalized = normalizePersonSummary(item)
            people.push(normalized)
            results.push(normalized)
        }
    })

    return {
        query: cleanQuery,
        page: payload.page || page || 1,
        totalPages: Math.min(payload.total_pages || 0, 500),
        totalResults: payload.total_results || 0,
        results,
        movies,
        tv,
        people,
        counts: {
            movies: movies.length,
            tv: tv.length,
            people: people.length,
            total: results.length
        }
    }
}

const searchSuggestions = async (query) => {
    const cleanQuery = String(query || "").trim()

    if (!cleanQuery) {
        throw new ApiError(400, "Search query is required")
    }

    if (cleanQuery.length > 100) {
        throw new ApiError(400, "Search query must be 100 characters or fewer")
    }

    const payload = await requestTmdb(
        "/search/multi",
        {
            query: cleanQuery,
            page: 1,
            include_adult: false
        },
        LIST_TTL_MS
    )

    const results = []

    for (const item of payload.results || []) {
        if (results.length >= 10) break

        if (item.media_type === "movie") {
            const movie = normalizeMovie(item)

            results.push({
                id: movie.id,
                type: "movie",
                title: movie.title,
                year: movie.year,
                rating: movie.rating,
                posterUrl: movie.posterUrl,
                subtitle: "Movie"
            })
            continue
        }

        if (item.media_type === "tv") {
            const show = normalizeTv(item)

            results.push({
                id: show.id,
                type: "tv",
                title: show.title,
                year: show.year,
                rating: show.rating,
                posterUrl: show.posterUrl,
                subtitle: "TV series"
            })
            continue
        }

        if (item.media_type === "person") {
            const person = normalizePersonSummary(item)

            results.push({
                id: person.id,
                type: "person",
                title: person.name,
                subtitle: person.knownForDepartment || "Person",
                profileUrl: person.profileUrl,
                knownForText: person.knownForText
            })
        }
    }

    return {
        query: cleanQuery,
        results
    }
}

const normalizeCrewMember = (member = {}) => {
    const profile = getImage(member.profile_path, "w185")

    return {
        id: member.id,
        name: member.name || "Unknown",
        job: member.job || null,
        department: member.department || null,
        profile,
        profileUrl: profile?.url || null
    }
}

const buildDirectors = (crew = []) => {
    const seen = new Set()
    const directors = []

    crew.forEach((member) => {
        if (member.job !== "Director" || !member.id || seen.has(member.id)) return

        seen.add(member.id)
        directors.push(normalizeCrewMember(member))
    })

    return directors
}

const KEY_CREW_WRITING_JOBS = new Set([
    "Screenplay",
    "Writer",
    "Story",
    "Teleplay",
    "Screenstory",
    "Adaptation",
    "Dialogue",
    "Scenario",
    "Script",
    "Script Editor"
])

const KEY_CREW_JOBS = [
    "Screenplay",
    "Writer",
    "Story",
    "Teleplay",
    "Screenstory",
    "Adaptation",
    "Dialogue",
    "Scenario",
    "Script",
    "Script Editor",
    "Producer",
    "Executive Producer",
    "Director of Photography",
    "Original Music Composer",
    "Editor",
    "Production Designer",
    "Casting"
]

const buildKeyCrew = (crew = [], excludedIds = new Set()) => {
    const seen = new Set()
    const keyCrew = []

    KEY_CREW_JOBS.forEach((job) => {
        crew.forEach((member) => {
            if (member.job !== job || !member.id || seen.has(member.id)) return

            const isWritingJob = KEY_CREW_WRITING_JOBS.has(job)

            // Directors get their own section, but writer-directors still
            // belong in Key Crew because their writing credit matters.
            if (!isWritingJob && excludedIds.has(member.id)) return

            seen.add(member.id)
            keyCrew.push({
                ...normalizeCrewMember(member),
                job: isWritingJob ? "Writer" : member.job,
                creditJob: member.job
            })
        })
    })

    return keyCrew.slice(0, 8)
}

const WRITING_JOBS = new Set([
    "Writer",
    "Screenplay",
    "Story",
    "Teleplay",
    "Screenstory",
    "Characters",
    "Novel",
    "Theatre Play",
    "Adaptation",
    "Dialogue",
    "Scenario",
    "Script",
    "Script Editor",
    "Author",
    "Comic Book"
])

const isProductionJob = (job = "") => {
    return job.includes("Producer")
        || job === "Production Manager"
        || job === "Production Supervisor"
        || job === "Casting"
}

const getCreditMediaType = (raw = {}) => {
    if (raw.media_type === "tv") return "tv"
    if (raw.media_type === "movie") return "movie"

    return !raw.title && Boolean(raw.name) ? "tv" : "movie"
}

const getCreditReleaseDate = (raw = {}) => (
    raw.release_date || raw.first_air_date || null
)

const normalizeCreditBase = (raw = {}) => {
    const poster = getImage(raw.poster_path, "w342")
    const mediaType = getCreditMediaType(raw)
    const releaseDate = getCreditReleaseDate(raw)

    return {
        id: raw.id,
        mediaId: raw.id,
        movieId: mediaType === "movie" ? raw.id : null,
        title: raw.title || raw.name || raw.original_title || raw.original_name || "Untitled",
        originalTitle: raw.original_title || raw.original_name || null,
        poster,
        posterUrl: poster?.url || null,
        releaseDate,
        year: getYear(releaseDate),
        rating: getRating(raw.vote_average),
        voteCount: raw.vote_count || 0,
        popularity: raw.popularity ?? null,
        mediaType,
        type: mediaType
    }
}

const getCreditKey = (raw = {}) => `${getCreditMediaType(raw)}:${raw.id}`

const addFilmographyCredit = (map, raw, category, role, job) => {
    if (!raw?.id) return

    const key = getCreditKey(raw)
    const existing = map.get(key)

    if (existing) {
        if (role && !existing.roles.includes(role)) {
            existing.roles.push(role)
        }

        if (job && !existing.jobs.includes(job)) {
            existing.jobs.push(job)
        }

        const releaseDate = getCreditReleaseDate(raw)

        if (!existing.releaseDate && releaseDate) {
            existing.releaseDate = releaseDate
            existing.year = getYear(releaseDate)
        }

        return
    }

    map.set(key, {
        ...normalizeCreditBase(raw),
        category,
        roles: role ? [role] : [],
        jobs: job ? [job] : []
    })
}

const sortFilmography = (credits) => {
    return credits.sort((a, b) => {
        if (a.releaseDate && b.releaseDate && a.releaseDate !== b.releaseDate) {
            return a.releaseDate < b.releaseDate ? 1 : -1
        }

        if (a.releaseDate && !b.releaseDate) return -1
        if (!a.releaseDate && b.releaseDate) return 1

        return (b.popularity || 0) - (a.popularity || 0)
    })
}

const finalizeFilmography = (map) => {
    return sortFilmography(
        Array.from(map.values()).map((credit) => ({
            ...credit,
            role: credit.roles.join(" / ") || credit.jobs.join(" / ") || "Cast",
            job: credit.jobs.join(" / ") || null,
            roles: undefined,
            jobs: undefined
        }))
    )
}

const buildFilmography = (rawCredits = {}) => {
    const acting = new Map()
    const directing = new Map()
    const writing = new Map()
    const production = new Map()

    ;(rawCredits.cast || []).forEach((credit) => {
        addFilmographyCredit(
            acting,
            credit,
            "acting",
            credit.character || "Cast",
            null
        )
    })

    ;(rawCredits.crew || []).forEach((credit) => {
        const job = credit.job || ""

        if (job === "Director") {
            addFilmographyCredit(directing, credit, "directing", job, job)
        }

        if (WRITING_JOBS.has(job)) {
            addFilmographyCredit(writing, credit, "writing", job, job)
        }

        if (isProductionJob(job)) {
            addFilmographyCredit(production, credit, "production", job, job)
        }
    })

    const actingCredits = finalizeFilmography(acting)
    const directingCredits = finalizeFilmography(directing)
    const writingCredits = finalizeFilmography(writing)
    const productionCredits = finalizeFilmography(production)

    const allById = new Map()

    ;[
        ...actingCredits,
        ...directingCredits,
        ...writingCredits,
        ...productionCredits
    ].forEach((credit) => {
        const key = `${credit.type}:${credit.id}`

        if (!allById.has(key)) {
            allById.set(key, credit)
        }
    })

    const allCredits = Array.from(allById.values())
    const knownFor = [...allCredits]
        .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
        .slice(0, 6)

    return {
        acting: actingCredits,
        directing: directingCredits,
        writing: writingCredits,
        production: productionCredits,
        knownFor,
        counts: {
            acting: actingCredits.length,
            directing: directingCredits.length,
            writing: writingCredits.length,
            production: productionCredits.length,
            movies: allCredits.filter((credit) => credit.type === "movie").length,
            tv: allCredits.filter((credit) => credit.type === "tv").length,
            total: allById.size
        }
    }
}

const normalizeVideo = (video) => ({
    id: video.id,
    key: video.key,
    name: video.name || "Video",
    site: video.site,
    type: video.type,
    official: Boolean(video.official),
    url: video.site === "YouTube"
        ? `https://www.youtube.com/watch?v=${video.key}`
        : null
})

const getCollectionDetails = async (collectionId, fallback = {}) => {
    let payload

    try {
        payload = await requestTmdb(
            `/collection/${collectionId}`,
            {},
            DETAIL_TTL_MS
        )
    } catch (error) {
        if (error?.statusCode === 404) {
            throw new ApiError(404, "Collection not found")
        }

        throw error
    }

    return normalizeCollection(payload, fallback)
}

const getMovieDetails = async (movieId) => {
    let payload
    const genreMapPromise = getGenreMap()

    try {
        payload = await requestTmdb(
            `/movie/${movieId}`,
            {
                append_to_response: "credits,videos,similar,recommendations"
            },
            DETAIL_TTL_MS
        )
    } catch (error) {
        if (error?.statusCode === 404) {
            throw new ApiError(404, "Movie not found")
        }

        throw error
    }

    // Collection lookup is optional enrichment. A TMDB failure must never
    // take down the movie details page, so the card is simply omitted.
    const [genreMap, collection] = await Promise.all([
        genreMapPromise,
        payload.belongs_to_collection?.id
            ? getCollectionDetails(
                payload.belongs_to_collection.id,
                payload.belongs_to_collection
            ).catch(() => null)
            : null
    ])

    const movie = normalizeMovie(payload, genreMap)
    const cast = (payload.credits?.cast || []).slice(0, 20).map((member) => ({
        id: member.id,
        actor: member.name,
        character: member.character || "",
        profile: getImage(member.profile_path, "w185"),
        profileUrl: member.profile_path
            ? `${TMDB_IMAGE_BASE}w185${member.profile_path}`
            : null,
        department: member.known_for_department || "Acting",
        order: member.order
    }))

    const crew = payload.credits?.crew || []
    const directorsDetailed = buildDirectors(crew)
    const directors = directorsDetailed.map((member) => member.name)
    const writersDetailed = []
    const seenWriters = new Set()

    crew.forEach((member) => {
        if (
            !member.id
            || seenWriters.has(member.id)
            || !["Screenplay", "Writer", "Story"].includes(member.job)
        ) {
            return
        }

        seenWriters.add(member.id)
        writersDetailed.push(normalizeCrewMember(member))
    })

    const writers = writersDetailed.map((member) => member.name)
    const directorIds = new Set(directorsDetailed.map((member) => member.id))
    const keyCrew = buildKeyCrew(crew, directorIds)

    const videos = (payload.videos?.results || [])
        .filter((video) => video.site === "YouTube")
        .map(normalizeVideo)

    const trailer = videos.find(
        (video) => video.type === "Trailer" && video.official
    ) || videos.find(
        (video) => video.type === "Trailer"
    ) || videos.find(
        (video) => video.type === "Teaser"
    ) || null

    return {
        ...movie,
        tagline: payload.tagline || "",
        status: payload.status || null,
        duration: payload.runtime || null,
        runtime: payload.runtime || null,
        homepage: payload.homepage || null,
        imdbId: payload.imdb_id || null,
        budget: payload.budget || 0,
        revenue: payload.revenue || 0,
        spokenLanguages: (payload.spoken_languages || [])
            .map((language) => language.english_name || language.name)
            .filter(Boolean),
        productionCompanies: (payload.production_companies || []).map((company) => ({
            id: company.id,
            name: company.name,
            logo: getImage(company.logo_path, "w92")
        })),
        collection,
        cast,
        crew: {
            directors,
            directorsDetailed,
            director: directorsDetailed[0] || null,
            writers,
            writersDetailed,
            keyCrew
        },
        trailer,
        videos,
        similar: (payload.similar?.results || [])
            .slice(0, 12)
            .map((item) => normalizeMovie(item, genreMap)),
        recommendations: (payload.recommendations?.results || [])
            .slice(0, 12)
            .map((item) => normalizeMovie(item, genreMap))
    }
}

const getMovieSummary = async (movieId) => {
    const [payload, genreMap] = await Promise.all([
        requestTmdb(`/movie/${movieId}`, {}, DETAIL_TTL_MS),
        getGenreMap()
    ])

    return normalizeMovie(payload, genreMap)
}

const getMovieRecommendations = async (movieId, page) => {
    const [payload, genreMap] = await Promise.all([
        requestTmdb(`/movie/${movieId}/recommendations`, { page }, DETAIL_TTL_MS),
        getGenreMap()
    ])

    return normalizeList(payload, genreMap)
}

const getMovieSimilar = async (movieId, page) => {
    const [payload, genreMap] = await Promise.all([
        requestTmdb(`/movie/${movieId}/similar`, { page }, DETAIL_TTL_MS),
        getGenreMap()
    ])

    return normalizeList(payload, genreMap)
}

const normalizeNetwork = (raw = {}) => {
    const logo = getImage(raw.logo_path, "w92")

    return {
        id: raw.id,
        name: raw.name || "Network",
        logo,
        logoUrl: logo?.url || null,
        originCountry: raw.origin_country || null
    }
}

const normalizeSeasonSummary = (raw = {}) => {
    const poster = getImage(raw.poster_path, "w342")

    return {
        id: raw.id || `${raw.season_number}`,
        name: raw.name || `Season ${raw.season_number}`,
        overview: raw.overview || "",
        seasonNumber: raw.season_number ?? 0,
        episodeCount: raw.episode_count || 0,
        airDate: raw.air_date || null,
        year: getYear(raw.air_date),
        poster,
        posterUrl: poster?.url || null,
        rating: getRating(raw.vote_average),
        voteCount: raw.vote_count || 0
    }
}

const normalizeEpisode = (raw = {}, tvId = null) => {
    const still = getImage(raw.still_path, "w300")

    return {
        id: raw.id,
        tvId,
        name: raw.name || `Episode ${raw.episode_number || ""}`.trim(),
        overview: raw.overview || "",
        seasonNumber: raw.season_number ?? null,
        episodeNumber: raw.episode_number ?? null,
        airDate: raw.air_date || null,
        runtime: raw.runtime || null,
        rating: getRating(raw.vote_average),
        voteCount: raw.vote_count || 0,
        productionCode: raw.production_code || null,
        still,
        stillUrl: still?.url || null,
        guestStars: (raw.guest_stars || []).slice(0, 12).map((guest) => {
            const profile = getImage(guest.profile_path, "w185")

            return {
                id: guest.id,
                name: guest.name || "Guest",
                character: guest.character || "",
                profile,
                profileUrl: profile?.url || null
            }
        }),
        crew: (raw.crew || []).slice(0, 20).map((member) => ({
            ...normalizeCrewMember(member),
            creditId: member.credit_id || null
        }))
    }
}

const getAggregateCast = (payload = {}) => {
    const rawCast = payload.aggregate_credits?.cast || payload.credits?.cast || []

    return rawCast
        .slice(0, 24)
        .map((member) => {
            const profile = getImage(member.profile_path, "w185")
            const characters = (member.roles || [])
                .map((role) => role?.character)
                .filter(Boolean)
            const character = characters.length
                ? Array.from(new Set(characters)).slice(0, 2).join(" / ")
                : member.character || ""

            return {
                id: member.id,
                actor: member.name || "Unknown",
                name: member.name || "Unknown",
                character,
                characters,
                profile,
                profileUrl: profile?.url || null,
                department: member.known_for_department || "Acting",
                order: member.order ?? 0,
                episodeCount: member.total_episode_count || null
            }
        })
        .sort((a, b) => (a.order || 0) - (b.order || 0))
}

const TV_KEY_CREW_JOBS = [
    "Creator",
    "Showrunner",
    "Executive Producer",
    "Producer",
    "Writer",
    "Teleplay",
    "Director",
    "Original Music Composer",
    "Director of Photography",
    "Editor",
    "Casting"
]

const getAggregateCrew = (payload = {}) => {
    const rawCrew = payload.aggregate_credits?.crew || payload.credits?.crew || []

    const creatorsDetailed = (payload.created_by || []).map((creator) => {
        const profile = getImage(creator.profile_path, "w185")

        return {
            id: creator.id,
            name: creator.name || "Unknown",
            job: "Creator",
            department: "Production",
            profile,
            profileUrl: profile?.url || null
        }
    })

    const normalizedCrew = rawCrew.map((member) => {
        const jobs = (member.jobs || [])
            .map((job) => job?.job)
            .filter(Boolean)
        const job = member.job || jobs[0] || null

        return {
            ...normalizeCrewMember({ ...member, job }),
            jobs,
            episodeCount: member.total_episode_count || null
        }
    })

    const seenDirectors = new Set()
    const directorsDetailed = normalizedCrew
        .filter((member) => {
            if (
                !member.id
                || seenDirectors.has(member.id)
                || !(member.job === "Director" || member.jobs?.includes("Director"))
            ) {
                return false
            }

            seenDirectors.add(member.id)
            return true
        })
        .slice(0, 8)
        .map((member) => ({ ...member, job: "Director" }))

    const creatorIds = new Set(creatorsDetailed.map((creator) => creator.id))
    const keyCrew = []
    const seenCrew = new Set()

    TV_KEY_CREW_JOBS.forEach((jobName) => {
        normalizedCrew.forEach((member) => {
            if (
                !member.id
                || seenCrew.has(member.id)
                || !member.jobs?.includes(jobName)
            ) {
                return
            }

            if (creatorIds.has(member.id)) {
                return
            }

            seenCrew.add(member.id)
            keyCrew.push({
                ...member,
                job: jobName,
                creditJob: jobName
            })
        })
    })

    const writersDetailed = []
    const seenWriters = new Set()

    normalizedCrew.forEach((member) => {
        if (
            !member.id
            || seenWriters.has(member.id)
            || !(member.job === "Writer" || member.jobs?.includes("Writer") || member.jobs?.includes("Teleplay"))
        ) {
            return
        }

        seenWriters.add(member.id)
        writersDetailed.push({ ...member, job: "Writer" })
    })

    return {
        creators: creatorsDetailed.map((creator) => creator.name),
        creatorsDetailed,
        directors: directorsDetailed.map((director) => director.name),
        directorsDetailed,
        writers: writersDetailed.map((writer) => writer.name),
        writersDetailed,
        keyCrew: keyCrew.slice(0, 10)
    }
}

const normalizeTvExternalIds = (payload = {}) => {
    const imdbId = payload.imdb_id || null
    const tvdbId = payload.tvdb_id || null
    const tvrageId = payload.tvrage_id || null
    const facebookId = payload.facebook_id || null
    const instagramId = payload.instagram_id || null
    const twitterId = payload.twitter_id || null

    const links = {}

    if (imdbId) {
        links.imdb = `https://www.imdb.com/title/${encodeURIComponent(imdbId)}/`
    }

    if (tvdbId) {
        links.tvdb = `https://thetvdb.com/series/${encodeURIComponent(tvdbId)}`
    }

    if (facebookId) {
        links.facebook = `https://www.facebook.com/${encodeURIComponent(facebookId)}`
    }

    if (instagramId) {
        links.instagram = `https://www.instagram.com/${encodeURIComponent(instagramId)}`
    }

    if (twitterId) {
        links.twitter = `https://twitter.com/${encodeURIComponent(twitterId)}`
    }

    return {
        imdbId,
        tvdbId,
        tvrageId,
        facebookId,
        instagramId,
        twitterId,
        links
    }
}

const getTvDetails = async (tvId) => {
    let payload

    try {
        payload = await requestTmdb(
            `/tv/${tvId}`,
            {
                append_to_response: "aggregate_credits,videos,similar,recommendations,external_ids"
            },
            DETAIL_TTL_MS
        )
    } catch (error) {
        if (error?.statusCode === 404) {
            throw new ApiError(404, "TV show not found")
        }

        throw error
    }

    const genreMap = await getTvGenreMap()
    const show = normalizeTv(payload, genreMap)
    const videos = (payload.videos?.results || [])
        .filter((video) => video.site === "YouTube")
        .map(normalizeVideo)

    const trailer = videos.find(
        (video) => video.type === "Trailer" && video.official
    ) || videos.find(
        (video) => video.type === "Trailer"
    ) || videos.find(
        (video) => video.type === "Teaser"
    ) || null

    const seasons = (payload.seasons || [])
        .map(normalizeSeasonSummary)
        .sort((a, b) => a.seasonNumber - b.seasonNumber)

    const cast = getAggregateCast(payload)
    const crew = getAggregateCrew(payload)

    return {
        ...show,
        tagline: payload.tagline || "",
        homepage: safeHttpUrl(payload.homepage),
        number_of_seasons: payload.number_of_seasons ?? seasons.length,
        number_of_episodes: payload.number_of_episodes ?? null,
        status: payload.status || show.status || null,
        type: "tv",
        mediaType: "tv",
        showType: payload.type || null,
        inProduction: Boolean(payload.in_production),
        firstAirDate: payload.first_air_date || show.firstAirDate || null,
        lastAirDate: payload.last_air_date || null,
        lastEpisodeToAir: payload.last_episode_to_air
            ? normalizeEpisode(payload.last_episode_to_air, show.id)
            : null,
        nextEpisodeToAir: payload.next_episode_to_air
            ? normalizeEpisode(payload.next_episode_to_air, show.id)
            : null,
        seasons,
        seasonCount: seasons.length,
        createdBy: crew.creatorsDetailed,
        networks: (payload.networks || []).map(normalizeNetwork),
        productionCompanies: (payload.production_companies || []).map((company) => ({
            id: company.id,
            name: company.name || "Production company",
            logo: getImage(company.logo_path, "w92")
        })),
        productionCountries: (payload.production_countries || [])
            .map((country) => country.name)
            .filter(Boolean),
        spokenLanguages: (payload.spoken_languages || [])
            .map((language) => language.english_name || language.name)
            .filter(Boolean),
        originCountry: Array.isArray(payload.origin_country) ? payload.origin_country : [],
        cast,
        crew,
        trailer,
        videos,
        externalIds: normalizeTvExternalIds({
            ...payload.external_ids,
            imdb_id: payload.external_ids?.imdb_id || payload.imdb_id
        }),
        similar: normalizeTvList(payload.similar || {}, genreMap).results.slice(0, 12),
        recommendations: normalizeTvList(payload.recommendations || {}, genreMap).results.slice(0, 12)
    }
}

const getTvSummary = async (tvId) => {
    let payload

    try {
        payload = await requestTmdb(`/tv/${tvId}`, {}, DETAIL_TTL_MS)
    } catch (error) {
        if (error?.statusCode === 404) {
            throw new ApiError(404, "TV show not found")
        }

        throw error
    }

    const genreMap = await getTvGenreMap()

    return normalizeTv(payload, genreMap)
}

const getTvSeason = async (tvId, seasonNumber) => {
    let payload

    try {
        payload = await requestTmdb(
            `/tv/${tvId}/season/${seasonNumber}`,
            {},
            DETAIL_TTL_MS
        )
    } catch (error) {
        if (error?.statusCode === 404) {
            throw new ApiError(404, "TV season not found")
        }

        throw error
    }

    const poster = getImage(payload.poster_path, "w500")

    return {
        id: payload.id,
        tvId,
        name: payload.name || `Season ${seasonNumber}`,
        overview: payload.overview || "",
        seasonNumber: payload.season_number ?? seasonNumber,
        airDate: payload.air_date || null,
        year: getYear(payload.air_date),
        poster,
        posterUrl: poster?.url || null,
        rating: getRating(payload.vote_average),
        voteCount: payload.vote_count || 0,
        episodeCount: (payload.episodes || []).length,
        episodes: (payload.episodes || []).map((episode) => (
            normalizeEpisode(episode, tvId)
        ))
    }
}

const getTvEpisode = async (tvId, seasonNumber, episodeNumber) => {
    let payload

    try {
        payload = await requestTmdb(
            `/tv/${tvId}/season/${seasonNumber}/episode/${episodeNumber}`,
            {},
            DETAIL_TTL_MS
        )
    } catch (error) {
        if (error?.statusCode === 404) {
            throw new ApiError(404, "TV episode not found")
        }

        throw error
    }

    return normalizeEpisode(payload, tvId)
}

const getTvCredits = async (tvId) => {
    let payload

    try {
        payload = await requestTmdb(
            `/tv/${tvId}/aggregate_credits`,
            {},
            DETAIL_TTL_MS
        )
    } catch (error) {
        if (error?.statusCode === 404) {
            throw new ApiError(404, "TV show not found")
        }

        throw error
    }

    return {
        id: payload.id,
        cast: getAggregateCast({ aggregate_credits: payload }),
        crew: getAggregateCrew({ aggregate_credits: payload })
    }
}

const getActorMediaCredits = async (personId) => {
    const id = Number(personId)

    if (!Number.isSafeInteger(id) || id < 1) {
        throw new ApiError(400, "Invalid person id")
    }

    let payload

    try {
        payload = await requestTmdb(
            `/person/${id}/combined_credits`,
            {},
            DETAIL_TTL_MS
        )
    } catch (error) {
        if (error?.statusCode === 404) {
            throw new ApiError(404, "Person not found")
        }

        throw error
    }

    const [movieGenreMap, tvGenreMap] = await Promise.all([
        getGenreMap(),
        getTvGenreMap()
    ])
    const seen = new Set()
    const credits = []

    ;(Array.isArray(payload.cast) ? payload.cast : []).forEach((raw) => {
        if (!raw?.id) return

        const mediaType = raw.media_type === "tv"
            ? "tv"
            : (raw.media_type === "movie"
                ? "movie"
                : getCreditMediaType(raw))

        if (raw.media_type && raw.media_type !== "movie" && raw.media_type !== "tv") {
            return
        }

        const key = `${mediaType}:${raw.id}`

        if (seen.has(key)) return
        seen.add(key)

        const normalized = mediaType === "tv"
            ? normalizeTv(raw, tvGenreMap)
            : normalizeMovie(raw, movieGenreMap)

        if (normalized.adult) return

        credits.push(normalized)
    })

    return credits
}

const getTvRecommendations = async (tvId, page) => {
    const [payload, genreMap] = await Promise.all([
        requestTmdb(`/tv/${tvId}/recommendations`, { page }, DETAIL_TTL_MS),
        getTvGenreMap()
    ])

    return normalizeTvList(payload, genreMap)
}

const getTvSimilar = async (tvId, page) => {
    const [payload, genreMap] = await Promise.all([
        requestTmdb(`/tv/${tvId}/similar`, { page }, DETAIL_TTL_MS),
        getTvGenreMap()
    ])

    return normalizeTvList(payload, genreMap)
}

const getMediaSummary = async (mediaId, mediaType = "movie") => {
    return mediaType === "tv"
        ? getTvSummary(mediaId)
        : getMovieSummary(mediaId)
}

const sanitizeDiaryImagePath = (value) => {
    if (typeof value !== "string") return null

    const trimmed = value.trim()

    if (
        !trimmed
        || trimmed.length > 255
        || !trimmed.startsWith("/")
        || trimmed.startsWith("//")
    ) {
        return null
    }

    return trimmed
}

const buildTmdbImageUrl = (path, size = "w500") => {
    const safePath = sanitizeDiaryImagePath(path)

    if (!safePath) return null

    return getImage(safePath, size)?.url || null
}

const normalizeDiaryGenres = (rawGenres) => {
    const seen = new Set()
    const genres = []

    ;(Array.isArray(rawGenres) ? rawGenres : []).forEach((genre) => {
        const id = Number(genre?.id)
        const name = typeof genre?.name === "string" ? genre.name.trim() : ""

        if (!Number.isSafeInteger(id) || id < 1 || !name || seen.has(id)) {
            return
        }

        seen.add(id)
        genres.push({ id, name: name.slice(0, 100) })
    })

    return genres
}

const normalizeDiaryCast = (rawCast) => {
    const seen = new Set()
    const cast = []

    const candidates = (Array.isArray(rawCast) ? rawCast : [])
        .map((member, index) => {
            const id = Number(member?.id)
            const name = typeof member?.name === "string" ? member.name.trim() : ""

            if (!Number.isSafeInteger(id) || id < 1 || !name) return null

            const orderValue = Number(member?.order)

            return {
                id,
                name: name.slice(0, 150),
                profilePath: sanitizeDiaryImagePath(member?.profile_path),
                order: Number.isFinite(orderValue) ? orderValue : index
            }
        })
        .filter(Boolean)
        .sort((a, b) => a.order - b.order)

    for (const member of candidates) {
        if (seen.has(member.id)) continue

        seen.add(member.id)
        cast.push(member)

        if (cast.length >= 10) break
    }

    return cast
}

// Captures the compact snapshot stored on diary entries. Credits are requested
// in the same TMDB call so logging a title never needs extra follow-up lookups.
const getDiaryMediaMetadata = async (tmdbId, mediaType = "movie") => {
    const isTv = mediaType === "tv"
    let payload

    try {
        payload = await requestTmdb(
            `/${isTv ? "tv" : "movie"}/${tmdbId}`,
            {
                append_to_response: isTv ? "aggregate_credits" : "credits"
            },
            DETAIL_TTL_MS
        )
    } catch (error) {
        if (error?.statusCode === 404) {
            throw new ApiError(404, isTv ? "TV show not found" : "Movie not found")
        }

        throw error
    }

    const rawTitle = isTv
        ? (payload.name || payload.original_name)
        : (payload.title || payload.original_title)
    const rawReleaseDate = isTv ? payload.first_air_date : payload.release_date
    const rawCast = isTv
        ? (payload.aggregate_credits?.cast || payload.credits?.cast)
        : payload.credits?.cast

    return {
        tmdbId,
        mediaType: isTv ? "tv" : "movie",
        title: String(rawTitle || "Untitled").trim().slice(0, 300) || "Untitled",
        posterPath: sanitizeDiaryImagePath(payload.poster_path),
        releaseDate: (
            typeof rawReleaseDate === "string"
            && /^\d{4}-\d{2}-\d{2}$/.test(rawReleaseDate)
        )
            ? rawReleaseDate
            : null,
        genres: normalizeDiaryGenres(payload.genres),
        cast: normalizeDiaryCast(rawCast)
    }
}

const GENDER_LABELS = {
    0: null,
    1: "Female",
    2: "Male",
    3: "Non-binary"
}

const safeHttpUrl = (value) => {
    if (!value) return null

    try {
        const url = new URL(String(value))

        return ["http:", "https:"].includes(url.protocol)
            ? url.toString()
            : null
    } catch {
        return null
    }
}

// TMDB's watch-provider response is the only source of availability links.
// Restricting the host to TMDB keeps a compromised/changed payload from
// turning provider cards into an open redirect.
const getWatchProviderLink = (value) => {
    if (!value) return null

    try {
        const url = new URL(String(value))
        const hostname = url.hostname.toLowerCase()

        if (
            url.protocol !== "https:"
            || (
                hostname !== "themoviedb.org"
                && !hostname.endsWith(".themoviedb.org")
            )
        ) {
            return null
        }

        return url.toString()
    } catch {
        return null
    }
}

const normalizeWatchProvider = (raw = {}) => {
    const id = Number(raw.provider_id)
    const name = typeof raw.provider_name === "string"
        ? raw.provider_name.trim()
        : ""

    if (!Number.isSafeInteger(id) || id < 1 || !name) {
        return null
    }

    const logo = getImage(raw.logo_path, "w92")

    return {
        id,
        name,
        logo,
        logoUrl: logo?.url || null,
        displayPriority: Number.isFinite(Number(raw.display_priority))
            ? Number(raw.display_priority)
            : null
    }
}

const normalizeWatchProviderList = (providers) => {
    const seen = new Set()

    return (Array.isArray(providers) ? providers : [])
        .map(normalizeWatchProvider)
        .filter((provider) => {
            if (!provider || seen.has(provider.id)) return false

            seen.add(provider.id)
            return true
        })
        .sort((a, b) => {
            const priorityA = a.displayPriority ?? Number.MAX_SAFE_INTEGER
            const priorityB = b.displayPriority ?? Number.MAX_SAFE_INTEGER

            if (priorityA !== priorityB) return priorityA - priorityB

            return a.name.localeCompare(b.name)
        })
        .map(({ displayPriority, ...provider }) => provider)
}

const getWatchProviders = async (
    mediaType,
    mediaId,
    countryCode = DEFAULT_WATCH_PROVIDER_COUNTRY
) => {
    if (mediaType !== "movie" && mediaType !== "tv") {
        throw new ApiError(400, "Invalid media type. Use movie or tv")
    }

    const id = Number(mediaId)

    if (!Number.isSafeInteger(id) || id < 1) {
        throw new ApiError(400, "Invalid media id")
    }

    const country = getWatchProviderCountry(
        parseWatchProviderCountry(countryCode)
    )

    let payload

    try {
        // Fetching all regions once lets every country switch reuse the same
        // cached TMDB response instead of issuing one request per country.
        payload = await requestTmdb(
            `/${mediaType}/${id}/watch/providers`,
            {},
            WATCH_PROVIDER_TTL_MS
        )
    } catch (error) {
        if (error?.statusCode === 404) {
            throw new ApiError(
                404,
                `${mediaType === "tv" ? "TV show" : "Movie"} watch providers not found`
            )
        }

        throw error
    }

    const results = payload?.results
        && typeof payload.results === "object"
        && !Array.isArray(payload.results)
        ? payload.results
        : {}

    const region = results[country.code]
        && typeof results[country.code] === "object"
        && !Array.isArray(results[country.code])
        ? results[country.code]
        : null

    const categories = Object.fromEntries(
        Object.entries(WATCH_PROVIDER_CATEGORIES).map(([key, tmdbKey]) => [
            key,
            normalizeWatchProviderList(region?.[tmdbKey])
        ])
    )

    const available = Object.values(categories).some(
        (providers) => providers.length > 0
    )

    return {
        mediaType,
        mediaId: id,
        country,
        link: getWatchProviderLink(region?.link),
        available,
        categories,
        attribution: WATCH_PROVIDER_ATTRIBUTION
    }
}

const normalizeExternalIds = (raw = {}) => {
    const imdbId = raw.imdb_id || null
    const wikidataId = raw.wikidata_id || null
    const facebookId = raw.facebook_id || null
    const instagramId = raw.instagram_id || null
    const twitterId = raw.twitter_id || null
    const tiktokId = raw.tiktok_id || null
    const youtubeId = raw.youtube_id || null

    const links = {}

    if (imdbId) {
        links.imdb = `https://www.imdb.com/name/${encodeURIComponent(imdbId)}`
    }

    if (wikidataId) {
        links.wikidata = `https://www.wikidata.org/wiki/${encodeURIComponent(wikidataId)}`
    }

    if (facebookId) {
        links.facebook = `https://www.facebook.com/${encodeURIComponent(facebookId)}`
    }

    if (instagramId) {
        links.instagram = `https://www.instagram.com/${encodeURIComponent(instagramId)}`
    }

    if (twitterId) {
        links.twitter = `https://twitter.com/${encodeURIComponent(twitterId)}`
    }

    if (tiktokId) {
        links.tiktok = `https://www.tiktok.com/@${encodeURIComponent(tiktokId)}`
    }

    if (youtubeId) {
        links.youtube = `https://www.youtube.com/channel/${encodeURIComponent(youtubeId)}`
    }

    return {
        imdbId,
        wikidataId,
        facebookId,
        instagramId,
        twitterId,
        tiktokId,
        youtubeId,
        links
    }
}

const personExternalIdCache = new Map()

const setPersonExternalIds = (personId, externalIds) => {
    if (personExternalIdCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = personExternalIdCache.keys().next().value
        if (oldestKey) personExternalIdCache.delete(oldestKey)
    }

    personExternalIdCache.set(Number(personId), {
        externalIds,
        expiresAt: Date.now() + DETAIL_TTL_MS
    })
}

const getPersonExternalIdsFromCache = (personId) => {
    const entry = personExternalIdCache.get(Number(personId))

    if (!entry) return null

    if (entry.expiresAt <= Date.now()) {
        personExternalIdCache.delete(Number(personId))
        return null
    }

    return entry.externalIds
}

const getPersonDetails = async (personId) => {
    let payload

    try {
        payload = await requestTmdb(
            `/person/${personId}`,
            {
                append_to_response: "combined_credits,external_ids"
            },
            DETAIL_TTL_MS
        )
    } catch (error) {
        if (error?.statusCode === 404) {
            throw new ApiError(404, "Person not found")
        }

        throw error
    }

    const externalIds = normalizeExternalIds(payload.external_ids || {})
    const filmography = buildFilmography(payload.combined_credits || {})
    const profile = getImage(payload.profile_path, "h632")

    setPersonExternalIds(personId, externalIds)

    return {
        id: payload.id,
        name: payload.name || "Unknown person",
        biography: payload.biography?.trim() || "",
        profile,
        profileUrl: profile?.url || null,
        birthday: payload.birthday || null,
        deathday: payload.deathday || null,
        placeOfBirth: payload.place_of_birth || null,
        gender: payload.gender ?? 0,
        genderLabel: GENDER_LABELS[payload.gender] || null,
        knownForDepartment: payload.known_for_department || null,
        alsoKnownAs: (payload.also_known_as || [])
            .filter(Boolean)
            .slice(0, 12),
        homepage: safeHttpUrl(payload.homepage),
        popularity: payload.popularity ?? null,
        adult: Boolean(payload.adult),
        externalIds,
        knownFor: filmography.knownFor,
        filmography: {
            acting: filmography.acting,
            directing: filmography.directing,
            writing: filmography.writing,
            production: filmography.production,
            counts: filmography.counts
        }
    }
}

const unavailableAwards = (reason) => ({
    available: false,
    source: "Wikidata",
    sourceUrl: null,
    items: [],
    awards: [],
    nominations: [],
    counts: {
        awards: 0,
        nominations: 0
    },
    reason
})

const getPersonAwards = async (personId) => {
    let externalIds = getPersonExternalIdsFromCache(personId)

    if (!externalIds) {
        try {
            const payload = await requestTmdb(
                `/person/${personId}/external_ids`,
                {},
                DETAIL_TTL_MS
            )

            externalIds = normalizeExternalIds(payload)
            setPersonExternalIds(personId, externalIds)
        } catch (error) {
            if (error?.statusCode === 404) {
                throw new ApiError(404, "Person not found")
            }

            throw error
        }
    }

    if (!externalIds.wikidataId) {
        return unavailableAwards(
            "This person has no linked Wikidata profile, so verified awards data is unavailable."
        )
    }

    return getAwardsForWikidataId(externalIds.wikidataId)
}

export {
    MOVIE_CATEGORIES,
    TV_CATEGORIES,
    SORT_BY_OPTIONS,
    getGenres,
    getTvGenres,
    getLanguages,
    resolveGenreId,
    resolveTvGenreId,
    getMoviesByCategory,
    getTvByCategory,
    getTvByGenre,
    searchMovies,
    searchTv,
    searchMulti,
    searchSuggestions,
    discoverMovies,
    discoverMoviesByGenre,
    discoverTv,
    getMovieDetails,
    getMovieSummary,
    getMovieRecommendations,
    getMovieSimilar,
    getCollectionDetails,
    getTvDetails,
    getTvSummary,
    getTvSeason,
    getTvEpisode,
    getTvCredits,
    getActorMediaCredits,
    getTvRecommendations,
    getTvSimilar,
    getMediaSummary,
    getDiaryMediaMetadata,
    buildTmdbImageUrl,
    getWatchProviders,
    getPersonDetails,
    getPersonAwards
}
