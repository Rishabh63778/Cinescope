import test, { after, before, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { once } from "node:events"
import jwt from "jsonwebtoken"

process.env.CORS_ORIGIN = "http://localhost:5173"
process.env.ACCESS_TOKEN_SECRET = "test-access-token-secret"
process.env.TMDB_ACCESS_TOKEN = "test-tmdb-token"
process.env.TMDB_BASE_URL = "https://tmdb.test/3"
process.env.TMDB_IMAGE_BASE_URL = "https://images.test/t/p/"
process.env.TMDB_LANGUAGE = "en-US"

const { default: app } = await import("../src/app.js")
const { user } = await import("../src/models/user.models.js")
const { diaryEntry } = await import("../src/models/diary.models.js")
const { favourite } = await import("../src/models/favourite.models.js")
const { watchHistory } = await import("../src/models/watchHistory.models.js")
const { clearRecommendationCache } = await import(
    "../src/services/recommendationCache.service.js"
)

const USER_A = "507f1f77bcf86cd799439011"
const USER_B = "64b7f7b7f7b7f7b7f7b7f7b7"
const USER_C = "507f1f77bcf86cd799439021"
const USER_D = "507f1f77bcf86cd799439022"
const USER_E = "507f1f77bcf86cd799439023"
const USER_F = "507f1f77bcf86cd799439024"
const USER_G = "507f1f77bcf86cd799439025"
const USER_H = "507f1f77bcf86cd799439026"
const USER_I = "507f1f77bcf86cd799439027"
const USER_J = "507f1f77bcf86cd799439028"
const USER_K = "507f1f77bcf86cd799439029"
const USER_L = "507f1f77bcf86cd799439030"
const USER_M = "507f1f77bcf86cd799439031"
const USER_N = "507f1f77bcf86cd799439032"
const USER_C2 = "507f1f77bcf86cd799439033"
const USER_W = "507f1f77bcf86cd799439034"

const userRecords = new Map([
    [USER_A, { _id: USER_A, email: "usera@example.com", username: "usera" }],
    [USER_B, { _id: USER_B, email: "userb@example.com", username: "userb" }],
    [USER_C, { _id: USER_C, email: "userc@example.com", username: "userc" }],
    [USER_D, { _id: USER_D, email: "userd@example.com", username: "userd" }],
    [USER_E, { _id: USER_E, email: "usere@example.com", username: "usere" }],
    [USER_F, { _id: USER_F, email: "userf@example.com", username: "userf" }],
    [USER_G, { _id: USER_G, email: "userg@example.com", username: "userg" }],
    [USER_H, { _id: USER_H, email: "userh@example.com", username: "userh" }],
    [USER_I, { _id: USER_I, email: "useri@example.com", username: "useri" }],
    [USER_J, { _id: USER_J, email: "userj@example.com", username: "userj" }],
    [USER_K, { _id: USER_K, email: "userk@example.com", username: "userk" }],
    [USER_L, { _id: USER_L, email: "userl@example.com", username: "userl" }],
    [USER_M, { _id: USER_M, email: "userm@example.com", username: "userm" }],
    [USER_N, { _id: USER_N, email: "usern@example.com", username: "usern" }],
    [USER_C2, { _id: USER_C2, email: "userc2@example.com", username: "userc2" }],
    [USER_W, { _id: USER_W, email: "userw@example.com", username: "userw" }]
])

// Genre ids come from a generated pool so every test talks to unique discover
// URLs. TMDB service module caches responses for five minutes within a process.
const MOVIE_GENRES = Array.from({ length: 300 }, (_, index) => ({
    id: 810000 + index,
    name: `Movie Genre ${index + 1}`
}))
const TV_GENRES = Array.from({ length: 300 }, (_, index) => ({
    id: 820000 + index,
    name: `TV Genre ${index + 1}`
}))
let movieGenreCursor = 0
let tvGenreCursor = 0

const nextGenre = (mediaType = "movie") => (
    mediaType === "tv"
        ? TV_GENRES[tvGenreCursor++]
        : MOVIE_GENRES[movieGenreCursor++]
)

const TRENDING_MOVIE = {
    id: 991001,
    media_type: "movie",
    title: "Trending Movie",
    overview: "A trending movie",
    poster_path: "/trending-movie.jpg",
    backdrop_path: "/trending-movie-backdrop.jpg",
    release_date: "2024-01-10",
    vote_average: 7.8,
    vote_count: 2000,
    popularity: 400,
    genre_ids: [MOVIE_GENRES[0].id],
    adult: false,
    original_language: "en"
}
const TRENDING_TV = {
    id: 991002,
    media_type: "tv",
    name: "Trending Show",
    overview: "A trending show",
    poster_path: "/trending-show.jpg",
    backdrop_path: "/trending-show-backdrop.jpg",
    first_air_date: "2024-02-11",
    vote_average: 8.0,
    vote_count: 900,
    popularity: 300,
    genre_ids: [TV_GENRES[0].id],
    adult: false,
    original_language: "en",
    number_of_seasons: 1,
    number_of_episodes: 8
}

const rawMovie = (id, overrides = {}) => ({
    id,
    media_type: "movie",
    title: `Movie ${id}`,
    overview: `Movie overview ${id}`,
    poster_path: `/poster-${id}.jpg`,
    backdrop_path: `/backdrop-${id}.jpg`,
    release_date: "2020-05-01",
    vote_average: 8,
    vote_count: 1200,
    popularity: 100,
    genre_ids: [MOVIE_GENRES[0].id],
    adult: false,
    original_language: "en",
    ...overrides
})

const rawTv = (id, overrides = {}) => ({
    id,
    media_type: "tv",
    name: `Show ${id}`,
    overview: `Show overview ${id}`,
    poster_path: `/show-${id}.jpg`,
    backdrop_path: `/show-backdrop-${id}.jpg`,
    first_air_date: "2021-02-03",
    vote_average: 7.5,
    vote_count: 500,
    popularity: 80,
    genre_ids: [TV_GENRES[0].id],
    adult: false,
    original_language: "en",
    number_of_seasons: 2,
    number_of_episodes: 16,
    ...overrides
})

let mediaIdCounter = 500000
const nextMediaId = () => {
    mediaIdCounter += 13
    return mediaIdCounter
}

let docIdCounter = 0
const nextDocId = () => {
    docIdCounter += 1
    return docIdCounter.toString(16).padStart(24, "0")
}

const createFixture = () => ({
    recommendations: {},
    similar: {},
    details: {},
    discoverMovies: {},
    discoverTv: {},
    credits: {},
    fail: null
})

let server
let baseURL
let docs
let fixture
let tmdbCalls
let profileFindCounts

const originalFetch = globalThis.fetch
const originalUserFindById = user.findById
const originalMethods = {
    diaryFind: diaryEntry.find,
    diaryFindOne: diaryEntry.findOne,
    diaryCreate: diaryEntry.create,
    diaryFindOneAndUpdate: diaryEntry.findOneAndUpdate,
    diaryFindOneAndDelete: diaryEntry.findOneAndDelete,
    diaryCountDocuments: diaryEntry.countDocuments,
    favouriteFind: favourite.find,
    favouriteFindOneAndUpdate: favourite.findOneAndUpdate,
    favouriteFindOneAndDelete: favourite.findOneAndDelete,
    historyFind: watchHistory.find,
    historyFindOneAndUpdate: watchHistory.findOneAndUpdate,
    historyFindOneAndDelete: watchHistory.findOneAndDelete
}

const signToken = (userId) => jwt.sign(
    { _id: userId },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: "1h" }
)

const jsonResponse = (payload) => ({
    ok: true,
    status: 200,
    json: async () => payload
})

const listPayload = (results = []) => ({
    page: 1,
    results,
    total_pages: results.length > 0 ? 1 : 0,
    total_results: results.length
})

const matchesFilter = (doc, filter = {}) => {
    for (const [key, expected] of Object.entries(filter || {})) {
        if (key === "$or") {
            if (!Array.isArray(expected) || !expected.some((part) => matchesFilter(doc, part))) {
                return false
            }

            continue
        }

        if (String(doc[key]) !== String(expected)) return false
    }

    return true
}

const compareValues = (a, b) => {
    if (a instanceof Date || b instanceof Date) {
        return new Date(a).getTime() - new Date(b).getTime()
    }

    if (typeof a === "number" && typeof b === "number") return a - b

    return String(a).localeCompare(String(b))
}

const sortDocuments = (rows, sortSpec) => {
    if (!sortSpec) return rows

    const entries = Object.entries(sortSpec)

    return [...rows].sort((a, b) => {
        for (const [key, direction] of entries) {
            const comparison = compareValues(a[key], b[key])

            if (comparison !== 0) {
                return comparison * (Number(direction) < 0 ? -1 : 1)
            }
        }

        return 0
    })
}

const createQuery = (executor) => {
    const state = {
        sortSpec: null,
        skip: 0,
        limit: null
    }
    const query = {
        select() {
            return query
        },
        sort(spec) {
            state.sortSpec = spec
            return query
        },
        skip(value) {
            state.skip = value
            return query
        },
        limit(value) {
            state.limit = value
            return query
        },
        lean: async () => executor(state),
        then(onFulfilled, onRejected) {
            return query.lean().then(onFulfilled, onRejected)
        }
    }

    return query
}

const createFindStub = (modelName, rowsGetter) => (filter) => {
    if (
        filter
        && Object.keys(filter).length === 1
        && filter.user !== undefined
    ) {
        profileFindCounts[modelName] += 1
    }

    return createQuery((state) => {
        let rows = sortDocuments(
            rowsGetter().filter((doc) => matchesFilter(doc, filter)),
            state.sortSpec
        )

        if (state.limit !== null) {
            rows = rows.slice(state.skip, state.skip + state.limit)
        } else if (state.skip) {
            rows = rows.slice(state.skip)
        }

        return rows.map((doc) => ({ ...doc }))
    })
}

const addDiary = ({
    user: userId,
    tmdbId,
    mediaType = "movie",
    title = `Diary ${tmdbId}`,
    genres = [],
    cast = [],
    watchedAt = "2024-01-01T12:00:00.000Z",
    posterPath = `/diary-${tmdbId}.jpg`,
    releaseDate = "2020-05-01"
}) => {
    const doc = {
        _id: nextDocId(),
        user: userId,
        tmdbId,
        mediaType,
        title,
        posterPath,
        releaseDate,
        genres,
        cast,
        watchedAt: new Date(watchedAt),
        createdAt: new Date(watchedAt),
        updatedAt: new Date(watchedAt)
    }

    docs.diary.push(doc)
    return doc
}

const addFavourite = ({
    user: userId,
    movieId,
    mediaType = "movie",
    createdAt = "2024-01-01T12:00:00.000Z"
}) => {
    const doc = {
        _id: nextDocId(),
        user: userId,
        movieId,
        mediaType,
        createdAt: new Date(createdAt),
        updatedAt: new Date(createdAt)
    }

    docs.favourites.push(doc)
    return doc
}

const addHistory = ({
    user: userId,
    movieId,
    progress = 40,
    watchedAt = "2024-01-01T12:00:00.000Z"
}) => {
    const doc = {
        _id: nextDocId(),
        user: userId,
        movieId,
        progress,
        watchedAt: new Date(watchedAt),
        createdAt: new Date(watchedAt),
        updatedAt: new Date(watchedAt)
    }

    docs.history.push(doc)
    return doc
}

const setDetail = (mediaType, id, {
    title,
    genres = [],
    cast = [],
    posterPath,
    backdropPath,
    releaseDate
} = {}) => {
    const key = `${mediaType}:${id}`
    const detailCast = cast.map((member, index) => ({
        id: member.id,
        name: member.name,
        profile_path: member.profilePath ?? "/actor.jpg",
        order: index
    }))

    if (mediaType === "tv") {
        fixture.details[key] = {
            id,
            name: title ?? `Show ${id}`,
            overview: `Show overview ${id}`,
            poster_path: posterPath ?? `/show-${id}.jpg`,
            backdrop_path: backdropPath ?? `/show-backdrop-${id}.jpg`,
            first_air_date: releaseDate ?? "2021-02-03",
            genres,
            aggregate_credits: { cast: detailCast }
        }
        return
    }

    fixture.details[key] = {
        id,
        title: title ?? `Movie ${id}`,
        overview: `Movie overview ${id}`,
        poster_path: posterPath ?? `/poster-${id}.jpg`,
        backdrop_path: backdropPath ?? `/backdrop-${id}.jpg`,
        release_date: releaseDate ?? "2020-05-01",
        genres,
        credits: { cast: detailCast }
    }
}

const createTmdbHandler = () => (target) => {
    const url = new URL(target)
    const path = url.pathname.replace(/^\/3/, "")

    tmdbCalls.push({
        url: target,
        path,
        search: url.searchParams
    })

    const failure = fixture.fail?.(path, url)

    if (failure) {
        if (failure.abort) {
            const error = new Error("The operation was aborted")
            error.name = "AbortError"
            throw error
        }

        return {
            ok: false,
            status: failure.status,
            json: async () => ({
                status_message: failure.message || "TMDB failure"
            })
        }
    }

    if (path === "/genre/movie/list") {
        return jsonResponse({ genres: MOVIE_GENRES })
    }

    if (path === "/genre/tv/list") {
        return jsonResponse({ genres: TV_GENRES })
    }

    if (path === "/trending/movie/week") {
        return jsonResponse(listPayload([TRENDING_MOVIE]))
    }

    if (path === "/trending/tv/week") {
        return jsonResponse(listPayload([TRENDING_TV]))
    }

    if (path === "/discover/movie") {
        const genreId = Number(url.searchParams.get("with_genres"))
        return jsonResponse(listPayload(fixture.discoverMovies[genreId] || []))
    }

    if (path === "/discover/tv") {
        const genreId = Number(url.searchParams.get("with_genres"))
        return jsonResponse(listPayload(fixture.discoverTv[genreId] || []))
    }

    let match = path.match(/^\/movie\/(\d+)\/(recommendations|similar)$/)

    if (match) {
        const key = `movie:${match[1]}`
        const bucket = match[2] === "recommendations"
            ? fixture.recommendations
            : fixture.similar
        return jsonResponse(listPayload(bucket[key] || []))
    }

    match = path.match(/^\/tv\/(\d+)\/(recommendations|similar)$/)

    if (match) {
        const key = `tv:${match[1]}`
        const bucket = match[2] === "recommendations"
            ? fixture.recommendations
            : fixture.similar
        return jsonResponse(listPayload(bucket[key] || []))
    }

    match = path.match(/^\/person\/(\d+)\/combined_credits$/)

    if (match) {
        return jsonResponse({
            id: Number(match[1]),
            cast: fixture.credits[Number(match[1])] || []
        })
    }

    match = path.match(/^\/(movie|tv)\/(\d+)$/)

    if (match) {
        const key = `${match[1]}:${match[2]}`
        const detail = fixture.details[key]

        if (!detail) {
            return {
                ok: false,
                status: 404,
                json: async () => ({ status_message: "Not found" })
            }
        }

        return jsonResponse(detail)
    }

    throw new Error(`Unexpected TMDB request: ${target}`)
}

const apiFetch = async (path, { method = "GET", token, body } = {}) => {
    const headers = {}

    if (token) headers.Authorization = `Bearer ${token}`
    if (body !== undefined) headers["content-type"] = "application/json"

    const response = await originalFetch(`${baseURL}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
    })

    return {
        response,
        body: await response.json()
    }
}

const resetProfileCounts = () => {
    profileFindCounts = {
        diary: 0,
        favourite: 0,
        history: 0
    }
}

const installModelStubs = () => {
    user.findById = (id) => ({
        select: async () => userRecords.get(String(id)) || null
    })

    diaryEntry.find = createFindStub("diary", () => docs.diary)
    diaryEntry.findOne = (filter) => createQuery((state) => {
        const rows = sortDocuments(
            docs.diary.filter((doc) => matchesFilter(doc, filter)),
            state.sortSpec
        )

        return rows[0] ? { ...rows[0] } : null
    })
    diaryEntry.create = async (document) => {
        const created = {
            ...document,
            _id: nextDocId(),
            createdAt: new Date(),
            updatedAt: new Date()
        }

        docs.diary.push(created)
        return { ...created }
    }
    diaryEntry.findOneAndUpdate = async (filter, update) => {
        const index = docs.diary.findIndex((doc) => matchesFilter(doc, filter))

        if (index === -1) return null

        const updated = {
            ...docs.diary[index],
            ...(update?.$set || {}),
            updatedAt: new Date()
        }

        docs.diary[index] = updated
        return { ...updated }
    }
    diaryEntry.findOneAndDelete = async (filter) => {
        const index = docs.diary.findIndex((doc) => matchesFilter(doc, filter))

        if (index === -1) return null

        const [removed] = docs.diary.splice(index, 1)
        return { ...removed }
    }
    diaryEntry.countDocuments = async (filter) => (
        docs.diary.filter((doc) => matchesFilter(doc, filter)).length
    )

    favourite.find = createFindStub("favourite", () => docs.favourites)
    favourite.findOneAndUpdate = async (filter, update) => {
        let existing = docs.favourites.find((doc) => matchesFilter(doc, filter))

        if (!existing) {
            existing = {
                _id: nextDocId(),
                user: filter.user,
                mediaType: filter.mediaType,
                movieId: filter.movieId,
                createdAt: new Date(),
                updatedAt: new Date(),
                ...(update?.$setOnInsert || {})
            }
            docs.favourites.push(existing)
        }

        return { ...existing }
    }
    favourite.findOneAndDelete = async (filter) => {
        const index = docs.favourites.findIndex((doc) => matchesFilter(doc, filter))

        if (index === -1) return null

        const [removed] = docs.favourites.splice(index, 1)
        return { ...removed }
    }

    watchHistory.find = createFindStub("history", () => docs.history)
    watchHistory.findOneAndUpdate = async (filter, update) => {
        const set = update?.$set || {}
        let existing = docs.history.find((doc) => matchesFilter(doc, filter))

        if (!existing) {
            existing = {
                _id: nextDocId(),
                user: filter.user,
                movieId: filter.movieId,
                progress: 0,
                watchedAt: new Date(),
                createdAt: new Date(),
                updatedAt: new Date(),
                ...(update?.$setOnInsert || {}),
                ...set
            }
            docs.history.push(existing)
        } else {
            Object.assign(existing, set, { updatedAt: new Date() })
        }

        return { ...existing }
    }
    watchHistory.findOneAndDelete = async (filter) => {
        const index = docs.history.findIndex((doc) => matchesFilter(doc, filter))

        if (index === -1) return null

        const [removed] = docs.history.splice(index, 1)
        return { ...removed }
    }
}

before(async () => {
    installModelStubs()

    server = app.listen(0)
    await once(server, "listening")
    baseURL = `http://127.0.0.1:${server.address().port}`

    globalThis.fetch = async (url, options) => {
        const target = String(url)

        if (!target.startsWith("https://tmdb.test/3")) {
            return originalFetch(url, options)
        }

        return createTmdbHandler()(target, options)
    }
})

beforeEach(() => {
    docs = {
        diary: [],
        favourites: [],
        history: []
    }
    docIdCounter = 0
    fixture = createFixture()
    tmdbCalls = []
    resetProfileCounts()
    clearRecommendationCache()
})

after(async () => {
    server.closeAllConnections?.()
    await new Promise((resolve) => server.close(resolve))

    globalThis.fetch = originalFetch
    user.findById = originalUserFindById
    diaryEntry.find = originalMethods.diaryFind
    diaryEntry.findOne = originalMethods.diaryFindOne
    diaryEntry.create = originalMethods.diaryCreate
    diaryEntry.findOneAndUpdate = originalMethods.diaryFindOneAndUpdate
    diaryEntry.findOneAndDelete = originalMethods.diaryFindOneAndDelete
    diaryEntry.countDocuments = originalMethods.diaryCountDocuments
    favourite.find = originalMethods.favouriteFind
    favourite.findOneAndUpdate = originalMethods.favouriteFindOneAndUpdate
    favourite.findOneAndDelete = originalMethods.favouriteFindOneAndDelete
    watchHistory.find = originalMethods.historyFind
    watchHistory.findOneAndUpdate = originalMethods.historyFindOneAndUpdate
    watchHistory.findOneAndDelete = originalMethods.historyFindOneAndDelete
})

test("every recommendations endpoint requires authentication", async () => {
    const endpoints = [
        "/api/recommendations",
        "/api/recommendations/because-you-watched",
        "/api/recommendations/favourites",
        "/api/recommendations/genres",
        "/api/recommendations/actors"
    ]

    for (const endpoint of endpoints) {
        const anonymous = await apiFetch(endpoint)

        assert.equal(anonymous.response.status, 401, endpoint)
        assert.equal(anonymous.body.success, false)

        const invalid = await apiFetch(endpoint, { token: "invalid-token" })

        assert.equal(invalid.response.status, 401, `${endpoint} invalid token`)
        assert.equal(invalid.body.success, false)
    }

    assert.equal(tmdbCalls.length, 0)
    assert.equal(profileFindCounts.diary, 0)
})

test("all required trending calls failing propagates a 503 error", async () => {
    fixture.fail = (path) => (
        path.startsWith("/trending/")
            ? { status: 429, message: "TMDB rate limit reached" }
            : null
    )

    const { response, body } = await apiFetch("/api/recommendations", {
        token: signToken(USER_N)
    })

    assert.equal(response.status, 503)
    assert.equal(body.success, false)
    assert.match(body.message, /rate limit/i)
})

test("partial fallback failure still returns the available media type", async () => {
    fixture.fail = (path) => (
        path === "/trending/movie/week"
            ? { status: 500, message: "movie trending failed" }
            : null
    )

    const { response, body } = await apiFetch("/api/recommendations", {
        token: signToken(USER_N)
    })

    assert.equal(response.status, 200)
    assert.equal(body.data.meta.fallback, true)
    assert.equal(body.data.meta.reason, "no-activity")
    assert.equal(body.data.items.length, 1)
    assert.equal(body.data.items[0].tmdbId, TRENDING_TV.id)
    assert.equal(body.data.items[0].mediaType, "tv")
    assert.equal(body.data.items[0].recommendationReason, "Trending pick to get you started")
})

test("recommendation identity comes from req.user and ignores client userId", async () => {
    const seedMovie = nextMediaId()
    const candidateMovie = nextMediaId()
    const recGenre = nextGenre("movie")

    addDiary({
        user: USER_A,
        tmdbId: seedMovie,
        title: "A Private Diary Movie",
        genres: [recGenre],
        watchedAt: "2024-01-02T12:00:00.000Z"
    })
    fixture.recommendations[`movie:${seedMovie}`] = [
        rawMovie(candidateMovie, { genre_ids: [recGenre.id] })
    ]

    const tokenA = signToken(USER_A)
    const tokenB = signToken(USER_B)

    const aWithQuery = await apiFetch(
        `/api/recommendations?userId=${USER_B}`,
        { token: tokenA }
    )

    assert.equal(aWithQuery.response.status, 200)
    assert.equal(aWithQuery.body.data.meta.personalized, true)
    assert.equal(aWithQuery.body.data.meta.fallback, false)
    assert.deepEqual(
        aWithQuery.body.data.items.map((item) => item.tmdbId),
        [candidateMovie]
    )
    assert.ok(!aWithQuery.body.data.items.some((item) => (
        item.tmdbId === TRENDING_MOVIE.id || item.tmdbId === TRENDING_TV.id
    )))

    const bWithQuery = await apiFetch(
        `/api/recommendations?userId=${USER_A}`,
        { token: tokenB }
    )

    assert.equal(bWithQuery.response.status, 200)
    assert.equal(bWithQuery.body.data.meta.fallback, true)
    assert.equal(bWithQuery.body.data.meta.reason, "no-activity")
    assert.deepEqual(
        bWithQuery.body.data.items.map((item) => item.tmdbId).sort(),
        [TRENDING_MOVIE.id, TRENDING_TV.id].sort()
    )
    assert.ok(!bWithQuery.body.data.items.some((item) => item.tmdbId === candidateMovie))
    assert.equal(profileFindCounts.diary, 2)
    assert.equal(profileFindCounts.favourite, 2)
    assert.equal(profileFindCounts.history, 2)
})

test("because-you-watched returns merged movie and TV contract with reasons and ranking", async () => {
    const movieSeed = nextMediaId()
    const showSeed = nextMediaId()
    const strongMovie = nextMediaId()
    const lowMovie = nextMediaId()
    const showCandidate = nextMediaId()
    const showCandidateTwo = nextMediaId()
    const movieGenreOne = nextGenre("movie")
    const movieGenreTwo = nextGenre("movie")
    const horrorGenre = nextGenre("movie")
    const tvGenreOne = nextGenre("tv")
    const tvGenreTwo = nextGenre("tv")

    addDiary({
        user: USER_A,
        tmdbId: movieSeed,
        mediaType: "movie",
        title: "Seed Movie One",
        genres: [movieGenreOne, movieGenreTwo],
        cast: [{ id: nextMediaId(), name: "Lead Actor", order: 0 }],
        watchedAt: "2024-01-01T12:00:00.000Z"
    })
    addDiary({
        user: USER_A,
        tmdbId: showSeed,
        mediaType: "tv",
        title: "Seed Show Two",
        genres: [tvGenreOne, tvGenreTwo],
        cast: [{ id: nextMediaId(), name: "Show Actor", order: 0 }],
        watchedAt: "2024-01-03T12:00:00.000Z"
    })

    const strongRaw = rawMovie(strongMovie, {
        genre_ids: [movieGenreOne.id, movieGenreTwo.id],
        vote_average: 8.8,
        vote_count: 3000,
        popularity: 250
    })
    const lowRaw = rawMovie(lowMovie, {
        genre_ids: [horrorGenre.id],
        vote_average: 5.1,
        vote_count: 12,
        popularity: 4
    })
    const showRaw = rawTv(showCandidate, {
        genre_ids: [tvGenreOne.id],
        vote_average: 7.8,
        vote_count: 800,
        popularity: 160
    })
    const showTwoRaw = rawTv(showCandidateTwo, {
        genre_ids: [tvGenreOne.id, tvGenreTwo.id],
        vote_average: 7.2,
        vote_count: 400,
        popularity: 90
    })

    fixture.recommendations[`movie:${movieSeed}`] = [
        strongRaw,
        lowRaw,
        rawMovie(movieSeed)
    ]
    fixture.similar[`movie:${movieSeed}`] = [
        strongRaw,
        rawMovie(movieSeed)
    ]
    fixture.recommendations[`tv:${showSeed}`] = [
        showRaw,
        showTwoRaw,
        rawTv(showSeed)
    ]

    const { response, body } = await apiFetch(
        "/api/recommendations/because-you-watched?limit=50",
        { token: signToken(USER_A) }
    )

    assert.equal(response.status, 200)
    assert.equal(body.success, true)

    const data = body.data

    assert.equal(data.section, "because-you-watched")
    assert.equal(data.title, "Because You Watched")
    assert.equal(typeof data.subtitle, "string")
    assert.equal(data.filters.page, 1)
    assert.equal(data.filters.limit, 50)
    assert.equal(data.filters.mediaType, "all")
    assert.equal(data.items.length, 4)
    assert.deepEqual(
        data.items.map((item) => item.tmdbId).sort((a, b) => a - b),
        [strongMovie, lowMovie, showCandidate, showCandidateTwo].sort((a, b) => a - b)
    )
    assert.ok(!data.items.some((item) => (
        item.tmdbId === movieSeed || item.tmdbId === showSeed
    )))

    const strongItem = data.items.find((item) => item.tmdbId === strongMovie)
    const lowItem = data.items.find((item) => item.tmdbId === lowMovie)
    const showItem = data.items.find((item) => item.tmdbId === showCandidate)

    assert.equal(strongItem.tmdbId, strongMovie)
    assert.equal(strongItem.mediaType, "movie")
    assert.equal(strongItem.title, `Movie ${strongMovie}`)
    assert.equal(strongItem.overview, `Movie overview ${strongMovie}`)
    assert.equal(strongItem.posterPath, `/poster-${strongMovie}.jpg`)
    assert.equal(strongItem.backdropPath, `/backdrop-${strongMovie}.jpg`)
    assert.equal(strongItem.releaseDate, "2020-05-01")
    assert.deepEqual(strongItem.genreIds, [movieGenreOne.id, movieGenreTwo.id])
    assert.equal(strongItem.voteAverage, 8.8)
    assert.equal(strongItem.popularity, 250)
    assert.equal(strongItem.source, "recommendation")
    assert.match(strongItem.recommendationReason, /Because you watched Seed Movie One/)
    assert.ok(strongItem.recommendationScore > 0)
    assert.equal(typeof strongItem.rankingSignals.similarity, "number")
    assert.equal(strongItem.id, strongMovie)
    assert.equal(strongItem.type, "movie")
    assert.equal(strongItem.year, 2020)
    assert.equal(strongItem.rating, 8.8)
    assert.equal(strongItem.poster.url, `https://images.test/t/p/w500/poster-${strongMovie}.jpg`)
    assert.equal(strongItem.backdrop.url, `https://images.test/t/p/w1280/backdrop-${strongMovie}.jpg`)
    assert.deepEqual(strongItem.genre, [movieGenreOne.name, movieGenreTwo.name])

    assert.equal(showItem.mediaType, "tv")
    assert.equal(showItem.type, "tv")
    assert.equal(showItem.firstAirDate, "2021-02-03")
    assert.equal(showItem.releaseDate, "2021-02-03")
    assert.equal(showItem.name, `Show ${showCandidate}`)
    assert.equal(showItem.seasonCount, 2)
    assert.equal(showItem.numberOfSeasons, 2)
    assert.equal(showItem.year, 2021)
    assert.match(showItem.recommendationReason, /Because you watched Seed Show Two/)

    assert.equal(strongItem.rankingSignals.similarity, 0.97)
    assert.ok(strongItem.rankingSignals.genreMatch > lowItem.rankingSignals.genreMatch)
    assert.ok(strongItem.recommendationScore > lowItem.recommendationScore)
    assert.ok(
        data.items.findIndex((item) => item.tmdbId === strongMovie)
        < data.items.findIndex((item) => item.tmdbId === lowMovie)
    )

    data.items.forEach((item) => {
        assert.doesNotMatch(
            item.recommendationReason,
            /machine learning|\bAI\b|neural/i
        )
    })

    assert.equal(data.pagination.page, 1)
    assert.equal(data.pagination.limit, 50)
    assert.equal(data.pagination.totalItems, 4)
    assert.equal(data.pagination.totalPages, 1)
    assert.equal(data.pagination.hasMore, false)
    assert.equal(data.pagination.hasNextPage, false)
    assert.equal(data.pagination.hasPreviousPage, false)
    assert.equal(data.meta.personalized, true)
    assert.equal(data.meta.fallback, false)
    assert.equal(data.meta.fallbackUsed, false)
    assert.equal(data.meta.reason, null)
    assert.equal(data.meta.emptyReason, null)
    assert.equal(data.meta.provider, "tmdb")
    assert.equal(data.meta.totalCandidates, 4)
    assert.equal(data.meta.rankingMethod, "weighted-transparent-signals")
    assert.deepEqual(data.meta.rankingWeights, {
        similarity: 0.32,
        genreMatch: 0.24,
        favouriteSimilarity: 0.16,
        watchedSimilarity: 0.16,
        popularity: 0.06,
        voteAverage: 0.06
    })
    assert.equal(data.meta.activity.diaryTitles, 2)
    assert.equal(data.meta.activity.hasDiary, true)
    assert.equal(data.meta.activity.favourites, 0)
})

test("actor preferences count unique titles instead of repeated diary rewatches", async () => {
    const movieOne = nextMediaId()
    const movieTwo = nextMediaId()
    const aliceCreditOne = nextMediaId()
    const aliceCreditTwo = nextMediaId()
    const bobCredit = nextMediaId()
    const aliceId = nextMediaId()
    const bobId = nextMediaId()
    const actionGenre = nextGenre("movie")
    const dramaGenre = nextGenre("movie")
    const tvGenre = nextGenre("tv")

    addDiary({
        user: USER_A,
        tmdbId: movieOne,
        title: "Rewatch Movie",
        genres: [actionGenre],
        cast: [
            { id: aliceId, name: "Alice Star", order: 0 },
            { id: bobId, name: "Bob Extra", order: 1 }
        ],
        watchedAt: "2024-01-01T12:00:00.000Z"
    })
    addDiary({
        user: USER_A,
        tmdbId: movieOne,
        title: "Rewatch Movie",
        genres: [actionGenre],
        cast: [
            { id: aliceId, name: "Alice Star", order: 0 },
            { id: bobId, name: "Bob Extra", order: 1 }
        ],
        watchedAt: "2024-01-05T12:00:00.000Z"
    })
    addDiary({
        user: USER_A,
        tmdbId: movieTwo,
        title: "Second Movie",
        genres: [dramaGenre],
        cast: [{ id: aliceId, name: "Alice Star", order: 0 }],
        watchedAt: "2024-01-03T12:00:00.000Z"
    })

    fixture.credits[aliceId] = [
        rawMovie(aliceCreditOne, {
            genre_ids: [actionGenre.id, dramaGenre.id],
            vote_average: 8.2,
            popularity: 150
        }),
        rawTv(aliceCreditTwo, {
            genre_ids: [tvGenre.id],
            vote_average: 8.0,
            popularity: 120
        }),
        rawMovie(movieOne),
        rawMovie(movieTwo)
    ]
    fixture.credits[bobId] = [
        rawTv(bobCredit, {
            genre_ids: [tvGenre.id],
            vote_average: 7.2,
            popularity: 70
        }),
        rawMovie(movieOne)
    ]

    const token = signToken(USER_A)
    const { response, body } = await apiFetch(
        "/api/recommendations/actors?limit=50",
        { token }
    )

    assert.equal(response.status, 200)
    assert.equal(body.data.title, "Discover New Actors")
    assert.equal(body.data.items.length, 3)
    assert.ok(!body.data.items.some((item) => (
        item.tmdbId === movieOne || item.tmdbId === movieTwo
    )))

    const aliceMovie = body.data.items.find((item) => item.tmdbId === aliceCreditOne)
    const aliceShow = body.data.items.find((item) => item.tmdbId === aliceCreditTwo)
    const bobShow = body.data.items.find((item) => item.tmdbId === bobCredit)

    assert.ok(aliceMovie)
    assert.ok(aliceShow)
    assert.ok(bobShow)
    assert.ok(body.data.items.every((item) => item.source === "actor"))
    assert.match(
        aliceMovie.recommendationReason,
        /More from Alice Star, who appears in 2 titles you watched or saved/
    )
    assert.match(
        aliceShow.recommendationReason,
        /More from Alice Star, who appears in 2 titles you watched or saved/
    )
    assert.equal(
        bobShow.recommendationReason.startsWith(
            "Stars Bob Extra, from a title you watched or saved"
        ),
        true
    )
    body.data.items.forEach((item) => {
        assert.doesNotMatch(item.recommendationReason, /3 titles/)
    })

    const bobIndex = body.data.items.findIndex((item) => item.tmdbId === bobCredit)
    assert.equal(bobIndex, body.data.items.length - 1)
    assert.equal(body.data.meta.activity.diaryTitles, 2)
    assert.equal(body.data.meta.activity.watchedTitles, 2)
    assert.equal(body.data.meta.personalized, true)

    const tvOnly = await apiFetch(
        "/api/recommendations/actors?limit=50&mediaType=tv",
        { token }
    )

    assert.equal(tvOnly.response.status, 200)
    assert.ok(tvOnly.body.data.items.length > 0)
    assert.ok(tvOnly.body.data.items.every((item) => item.mediaType === "tv"))
    assert.ok(!tvOnly.body.data.items.some((item) => item.tmdbId === aliceCreditOne))
    assert.deepEqual(
        tvOnly.body.data.items.map((item) => item.tmdbId).sort((a, b) => a - b),
        [aliceCreditTwo, bobCredit].sort((a, b) => a - b)
    )
})

test("favourites section enriches saved titles and filters by media type", async () => {
    const favMovie = nextMediaId()
    const favShow = nextMediaId()
    const movieRecOne = nextMediaId()
    const movieRecTwo = nextMediaId()
    const showRec = nextMediaId()
    const comedyGenre = nextGenre("movie")
    const dramaGenre = nextGenre("movie")
    const tvDramaGenre = nextGenre("tv")
    const favActor = nextMediaId()

    addFavourite({
        user: USER_A,
        movieId: favMovie,
        mediaType: "movie",
        createdAt: "2024-02-02T12:00:00.000Z"
    })
    addFavourite({
        user: USER_A,
        movieId: favShow,
        mediaType: "tv",
        createdAt: "2024-02-01T12:00:00.000Z"
    })
    setDetail("movie", favMovie, {
        title: "Fav Movie",
        genres: [comedyGenre, dramaGenre],
        cast: [{ id: favActor, name: "Fav Actor" }],
        posterPath: "/fav-poster.jpg"
    })
    setDetail("tv", favShow, {
        title: "Fav Show",
        genres: [tvDramaGenre],
        cast: [{ id: nextMediaId(), name: "Fav Show Actor" }]
    })

    fixture.recommendations[`movie:${favMovie}`] = [
        rawMovie(movieRecOne, {
            genre_ids: [comedyGenre.id],
            vote_average: 7.9
        }),
        rawMovie(movieRecTwo, { genre_ids: [comedyGenre.id, dramaGenre.id] }),
        rawMovie(favMovie)
    ]
    fixture.recommendations[`tv:${favShow}`] = [
        rawTv(showRec, { genre_ids: [tvDramaGenre.id] }),
        rawTv(favShow)
    ]

    const token = signToken(USER_A)
    const { response, body } = await apiFetch(
        "/api/recommendations/favourites?limit=50",
        { token }
    )

    assert.equal(response.status, 200)
    assert.equal(body.data.title, "Similar to Your Favourites")
    assert.equal(body.data.items.length, 3)
    assert.ok(!body.data.items.some((item) => (
        item.tmdbId === favMovie || item.tmdbId === favShow
    )))
    assert.ok(tmdbCalls.some((call) => (
        call.path === `/movie/${favMovie}`
        && call.search.get("append_to_response") === "credits"
    )))
    assert.ok(tmdbCalls.some((call) => (
        call.path === `/tv/${favShow}`
        && call.search.get("append_to_response") === "aggregate_credits"
    )))

    const recOne = body.data.items.find((item) => item.tmdbId === movieRecOne)
    const recShow = body.data.items.find((item) => item.tmdbId === showRec)

    assert.ok(recOne)
    assert.ok(recShow)
    assert.match(recOne.recommendationReason, /Because you saved Fav Movie to favourites/)
    assert.match(recShow.recommendationReason, /Because you saved Fav Show to favourites/)
    assert.equal(body.data.meta.activity.favourites, 2)
    assert.equal(body.data.meta.activity.hasFavourites, true)
    assert.equal(body.data.meta.activity.diaryTitles, 0)
    assert.equal(body.data.meta.personalized, true)

    const tvOnly = await apiFetch(
        "/api/recommendations/favourites?limit=50&type=tv",
        { token }
    )

    assert.equal(tvOnly.response.status, 200)
    assert.ok(tvOnly.body.data.items.length > 0)
    assert.ok(tvOnly.body.data.items.every((item) => item.mediaType === "tv"))
    assert.ok(!tvOnly.body.data.items.some((item) => item.tmdbId === movieRecOne))
    assert.deepEqual(tvOnly.body.data.items.map((item) => item.tmdbId), [showRec])

    const moviesOnly = await apiFetch(
        "/api/recommendations/favourites?limit=50&mediaType=movie",
        { token }
    )

    assert.equal(moviesOnly.response.status, 200)
    assert.ok(moviesOnly.body.data.items.length > 0)
    assert.ok(moviesOnly.body.data.items.every((item) => item.mediaType === "movie"))
    assert.ok(
        moviesOnly.body.data.items.some((item) => item.tmdbId === movieRecTwo)
        || moviesOnly.body.data.items.some((item) => item.tmdbId === movieRecOne)
    )
})

test("preferred genres discover movies and TV with transparent genre sources", async () => {
    const seedMovie = nextMediaId()
    const seedShow = nextMediaId()
    const genreOneMovie = nextMediaId()
    const genreTwoMovie = nextMediaId()
    const genreOneShow = nextMediaId()
    const genreTwoShow = nextMediaId()
    const dramaGenre = nextGenre("movie")
    const actionGenre = nextGenre("movie")
    const tvSciFiGenre = nextGenre("tv")
    const tvDramaGenre = nextGenre("tv")

    addDiary({
        user: USER_A,
        tmdbId: seedMovie,
        mediaType: "movie",
        title: "Genre Movie",
        genres: [actionGenre, dramaGenre],
        watchedAt: "2024-01-01T12:00:00.000Z"
    })
    addDiary({
        user: USER_A,
        tmdbId: seedShow,
        mediaType: "tv",
        title: "Genre Show",
        genres: [dramaGenre, tvSciFiGenre, tvDramaGenre],
        watchedAt: "2024-01-02T12:00:00.000Z"
    })

    fixture.discoverMovies[dramaGenre.id] = [
        rawMovie(genreOneMovie, {
            genre_ids: [dramaGenre.id],
            vote_average: 8.4,
            popularity: 140
        }),
        rawMovie(seedMovie, { genre_ids: [dramaGenre.id] })
    ]
    fixture.discoverMovies[actionGenre.id] = [
        rawMovie(genreTwoMovie, {
            genre_ids: [actionGenre.id],
            vote_average: 7.2,
            popularity: 90
        })
    ]
    fixture.discoverTv[dramaGenre.id] = [
        rawTv(genreOneShow, {
            genre_ids: [tvDramaGenre.id],
            vote_average: 8.1,
            popularity: 100
        })
    ]
    fixture.discoverTv[tvSciFiGenre.id] = [
        rawTv(genreTwoShow, {
            genre_ids: [tvSciFiGenre.id],
            vote_average: 7.9,
            popularity: 110
        })
    ]

    const { response, body } = await apiFetch(
        "/api/recommendations/genres?limit=50",
        { token: signToken(USER_A) }
    )

    assert.equal(response.status, 200)
    assert.equal(body.data.title, "Your Preferred Genres")
    assert.equal(body.data.meta.personalized, true)
    assert.equal(body.data.meta.fallback, false)
    assert.equal(body.data.items.length, 4)
    assert.ok(!body.data.items.some((item) => (
        item.tmdbId === seedMovie || item.tmdbId === seedShow
    )))
    assert.ok(body.data.items.every((item) => item.source === "genre"))

    const itemOne = body.data.items.find((item) => item.tmdbId === genreOneMovie)
    const itemTwo = body.data.items.find((item) => item.tmdbId === genreTwoMovie)
    const showOne = body.data.items.find((item) => item.tmdbId === genreOneShow)
    const showTwo = body.data.items.find((item) => item.tmdbId === genreTwoShow)

    assert.ok(itemOne)
    assert.ok(itemTwo)
    assert.ok(showOne)
    assert.ok(showTwo)
    assert.match(itemOne.recommendationReason, new RegExp(`Matches your preferred genre: ${dramaGenre.name}`))
    assert.match(itemTwo.recommendationReason, new RegExp(`Matches your preferred genre: ${actionGenre.name}`))
    assert.match(showOne.recommendationReason, new RegExp(`Matches your preferred genre: ${dramaGenre.name}`))
    assert.match(showTwo.recommendationReason, new RegExp(`Matches your preferred genre: ${tvSciFiGenre.name}`))
    assert.ok(itemOne.rankingSignals.genreMatch > 0)
    assert.ok(showTwo.rankingSignals.genreMatch > 0)

    const discoverCalls = tmdbCalls.filter((call) => call.path.startsWith("/discover/"))

    assert.ok(discoverCalls.some((call) => (
        call.path === "/discover/movie"
        && call.search.get("with_genres") === String(dramaGenre.id)
    )))
    assert.ok(discoverCalls.some((call) => (
        call.path === "/discover/tv"
        && call.search.get("with_genres") === String(tvSciFiGenre.id)
    )))
    discoverCalls.forEach((call) => {
        assert.equal(call.search.get("sort_by"), "popularity.desc")
        assert.equal(call.search.get("vote_average.gte"), "5.5")
        assert.equal(call.search.get("page"), "1")
        assert.equal(call.search.get("include_adult"), "false")
    })
})

test("new users get explicit empty states and trending fallbacks per section", async () => {
    const token = signToken(USER_N)

    const because = await apiFetch("/api/recommendations/because-you-watched", { token })

    assert.equal(because.response.status, 200)
    assert.equal(because.body.data.items.length, 0)
    assert.equal(because.body.data.meta.fallback, false)
    assert.equal(because.body.data.meta.personalized, false)
    assert.equal(because.body.data.meta.emptyReason, "no-diary")
    assert.match(because.body.data.message, /diary/i)

    const favourites = await apiFetch("/api/recommendations/favourites", { token })

    assert.equal(favourites.response.status, 200)
    assert.equal(favourites.body.data.items.length, 0)
    assert.equal(favourites.body.data.meta.emptyReason, "no-favourites")
    assert.match(favourites.body.data.message, /favourites/i)

    const actors = await apiFetch("/api/recommendations/actors", { token })

    assert.equal(actors.response.status, 200)
    assert.equal(actors.body.data.items.length, 0)
    assert.equal(actors.body.data.meta.emptyReason, "no-actors")
    assert.match(actors.body.data.message, /actor/i)
    assert.equal(tmdbCalls.length, 0, "Empty sections should not call TMDB")

    const recommended = await apiFetch("/api/recommendations", { token })

    assert.equal(recommended.response.status, 200)
    assert.equal(recommended.body.data.meta.fallback, true)
    assert.equal(recommended.body.data.meta.fallbackUsed, true)
    assert.equal(recommended.body.data.meta.personalized, false)
    assert.equal(recommended.body.data.meta.reason, "no-activity")
    assert.deepEqual(
        recommended.body.data.items.map((item) => item.tmdbId).sort(),
        [TRENDING_MOVIE.id, TRENDING_TV.id].sort()
    )
    assert.ok(recommended.body.data.items.every((item) => item.source === "fallback"))
    assert.ok(recommended.body.data.items.every((item) => (
        item.recommendationReason === "Trending pick to get you started"
    )))

    const genres = await apiFetch("/api/recommendations/genres", { token })

    assert.equal(genres.response.status, 200)
    assert.equal(genres.body.data.meta.fallback, true)
    assert.equal(genres.body.data.meta.reason, "no-genres")
    assert.equal(genres.body.data.items.length, 2)
    assert.ok(genres.body.data.items.every((item) => (
        item.recommendationReason === "Popular pick while we learn your favourite genres"
    )))
    assert.match(genres.body.data.message, /favourite genres/i)

    const recommendedTv = await apiFetch(
        "/api/recommendations?mediaType=tv",
        { token }
    )

    assert.equal(recommendedTv.response.status, 200)
    assert.deepEqual(
        recommendedTv.body.data.items.map((item) => item.tmdbId),
        [TRENDING_TV.id]
    )

    const genresMovies = await apiFetch(
        "/api/recommendations/genres?type=movie",
        { token }
    )

    assert.equal(genresMovies.response.status, 200)
    assert.deepEqual(
        genresMovies.body.data.items.map((item) => item.tmdbId),
        [TRENDING_MOVIE.id]
    )
})

test("section errors propagate TMDB status codes and partial failures degrade", async () => {
    const seedOne = nextMediaId()
    const seedTwo = nextMediaId()
    const candidate = nextMediaId()

    addDiary({ user: USER_C, tmdbId: seedOne, title: "Seed C" })

    fixture.fail = (path) => (
        path.startsWith(`/movie/${seedOne}/`) ? { status: 429, message: "rate limited" } : null
    )

    const rateLimited = await apiFetch("/api/recommendations/because-you-watched", {
        token: signToken(USER_C)
    })

    assert.equal(rateLimited.response.status, 503)
    assert.equal(rateLimited.body.success, false)
    assert.match(rateLimited.body.message, /rate limit/i)

    fixture.fail = null
    fixture.recommendations[`movie:${seedOne}`] = [rawMovie(candidate)]

    const recovered = await apiFetch("/api/recommendations/because-you-watched", {
        token: signToken(USER_C)
    })

    assert.equal(recovered.response.status, 200)
    assert.deepEqual(
        recovered.body.data.items.map((item) => item.tmdbId),
        [candidate]
    )

    const timeoutSeed = nextMediaId()

    addDiary({ user: USER_F, tmdbId: timeoutSeed, title: "Seed F" })
    fixture.fail = (path) => (
        path.startsWith(`/movie/${timeoutSeed}/`) ? { abort: true } : null
    )

    const timedOut = await apiFetch("/api/recommendations/because-you-watched", {
        token: signToken(USER_F)
    })

    assert.equal(timedOut.response.status, 504)
    assert.match(timedOut.body.message, /timed out/i)

    const upstreamSeed = nextMediaId()

    addDiary({ user: USER_G, tmdbId: upstreamSeed, title: "Seed G" })
    fixture.fail = (path) => (
        path.startsWith(`/movie/${upstreamSeed}/`)
            ? { status: 500, message: "Upstream TMDB error" }
            : null
    )

    const upstreamError = await apiFetch("/api/recommendations/because-you-watched", {
        token: signToken(USER_G)
    })

    assert.equal(upstreamError.response.status, 502)
    assert.equal(upstreamError.body.success, false)

    const partialSeedOne = nextMediaId()
    const partialSeedTwo = nextMediaId()
    const partialCandidate = nextMediaId()

    addDiary({
        user: USER_H,
        tmdbId: partialSeedOne,
        title: "Failing Seed",
        watchedAt: "2024-01-05T12:00:00.000Z"
    })
    addDiary({
        user: USER_H,
        tmdbId: partialSeedTwo,
        title: "Working Seed",
        watchedAt: "2024-01-02T12:00:00.000Z"
    })
    fixture.fail = (path) => (
        path.startsWith(`/movie/${partialSeedOne}/`) ? { status: 500, message: "boom" } : null
    )
    fixture.recommendations[`movie:${partialSeedTwo}`] = [
        rawMovie(partialCandidate)
    ]

    const partial = await apiFetch("/api/recommendations/because-you-watched", {
        token: signToken(USER_H)
    })

    assert.equal(partial.response.status, 200)
    assert.deepEqual(
        partial.body.data.items.map((item) => item.tmdbId),
        [partialCandidate]
    )
    assert.match(partial.body.data.items[0].recommendationReason, /Because you watched Working Seed/)

    const missingSeed = nextMediaId()

    addDiary({ user: USER_I, tmdbId: missingSeed, title: "Missing Seed" })
    fixture.fail = (path) => (
        path.startsWith(`/movie/${missingSeed}/`) ? { status: 404 } : null
    )

    const notFound = await apiFetch("/api/recommendations/because-you-watched", {
        token: signToken(USER_I)
    })

    assert.equal(notFound.response.status, 200)
    assert.equal(notFound.body.data.items.length, 0)
    assert.equal(notFound.body.data.meta.fallback, false)
    assert.equal(notFound.body.data.meta.emptyReason, "no-matches")
})

test("favourite metadata failures are reported, not cached, and degrade other sections", async () => {
    const favOne = nextMediaId()
    const favCandidate = nextMediaId()

    addFavourite({ user: USER_J, movieId: favOne, mediaType: "movie" })
    fixture.fail = (path) => (
        path === `/movie/${favOne}`
            ? { status: 429, message: "rate limited" }
            : null
    )

    const failed = await apiFetch("/api/recommendations/favourites", {
        token: signToken(USER_J)
    })

    assert.equal(failed.response.status, 503)
    assert.equal(failed.body.success, false)

    fixture.fail = null
    setDetail("movie", favOne, {
        title: "Recovered Favourite",
        genres: [nextGenre("movie")]
    })
    fixture.recommendations[`movie:${favOne}`] = [rawMovie(favCandidate)]

    const recovered = await apiFetch("/api/recommendations/favourites", {
        token: signToken(USER_J)
    })

    assert.equal(recovered.response.status, 200)
    assert.deepEqual(
        recovered.body.data.items.map((item) => item.tmdbId),
        [favCandidate]
    )

    const favTwo = nextMediaId()

    addFavourite({ user: USER_K, movieId: favTwo, mediaType: "movie" })
    fixture.fail = (path) => (
        path === `/movie/${favTwo}`
            ? { status: 500, message: "detail failure" }
            : null
    )

    const degraded = await apiFetch("/api/recommendations", {
        token: signToken(USER_K)
    })

    assert.equal(degraded.response.status, 200)
    assert.equal(degraded.body.data.meta.fallback, true)
    assert.equal(degraded.body.data.meta.reason, "no-activity")
    assert.equal(degraded.body.data.meta.activity.favourites, 0)
    assert.deepEqual(
        degraded.body.data.items.map((item) => item.tmdbId).sort(),
        [TRENDING_MOVIE.id, TRENDING_TV.id].sort()
    )
})

test("pagination is deterministic and query parameters are validated", async () => {
    const seed = nextMediaId()
    const candidateIds = [
        nextMediaId(),
        nextMediaId(),
        nextMediaId(),
        nextMediaId(),
        nextMediaId(),
        nextMediaId(),
        nextMediaId()
    ]
    const token = signToken(USER_M)

    addDiary({ user: USER_M, tmdbId: seed, title: "Paged Seed" })
    fixture.recommendations[`movie:${seed}`] = candidateIds.slice(0, 5).map((id) => (
        rawMovie(id)
    ))
    fixture.similar[`movie:${seed}`] = candidateIds.slice(4, 7).map((id) => (
        rawMovie(id)
    ))

    const pageOne = await apiFetch(
        "/api/recommendations/because-you-watched?limit=3&page=1",
        { token }
    )

    assert.equal(pageOne.response.status, 200)
    assert.equal(pageOne.body.data.items.length, 3)
    assert.equal(pageOne.body.data.pagination.page, 1)
    assert.equal(pageOne.body.data.pagination.limit, 3)
    assert.equal(pageOne.body.data.pagination.totalItems, 7)
    assert.equal(pageOne.body.data.pagination.totalPages, 3)
    assert.equal(pageOne.body.data.pagination.hasMore, true)
    assert.equal(pageOne.body.data.pagination.hasNextPage, true)
    assert.equal(pageOne.body.data.pagination.hasPreviousPage, false)

    const pageTwo = await apiFetch(
        "/api/recommendations/because-you-watched?limit=3&page=2",
        { token }
    )

    assert.equal(pageTwo.response.status, 200)
    assert.equal(pageTwo.body.data.items.length, 3)
    assert.equal(pageTwo.body.data.pagination.page, 2)
    assert.equal(pageTwo.body.data.pagination.hasPreviousPage, true)
    assert.equal(pageTwo.body.data.pagination.hasMore, true)

    const pageThree = await apiFetch(
        "/api/recommendations/because-you-watched?limit=3&page=3",
        { token }
    )

    assert.equal(pageThree.response.status, 200)
    assert.equal(pageThree.body.data.items.length, 1)
    assert.equal(pageThree.body.data.pagination.hasMore, false)
    assert.equal(pageThree.body.data.pagination.hasNextPage, false)

    const pageFour = await apiFetch(
        "/api/recommendations/because-you-watched?limit=3&page=4",
        { token }
    )

    assert.equal(pageFour.response.status, 200)
    assert.equal(pageFour.body.data.items.length, 0)
    assert.equal(pageFour.body.data.pagination.totalItems, 7)
    assert.equal(pageFour.body.data.pagination.hasPreviousPage, true)
    assert.equal(pageFour.body.data.pagination.hasMore, false)
    assert.equal(pageFour.body.data.meta.emptyReason, null)
    assert.equal(pageFour.body.data.message, "No more recommendations on this page.")

    const pagedIds = [
        ...pageOne.body.data.items,
        ...pageTwo.body.data.items,
        ...pageThree.body.data.items
    ].map((item) => item.tmdbId)

    assert.equal(pagedIds.length, 7)
    assert.equal(new Set(pagedIds).size, 7)
    assert.deepEqual([...pagedIds].sort((a, b) => a - b), [...candidateIds].sort((a, b) => a - b))

    const callsBeforeValidation = tmdbCalls.length

    resetProfileCounts()

    const endpoints = [
        "/api/recommendations",
        "/api/recommendations/because-you-watched",
        "/api/recommendations/favourites",
        "/api/recommendations/genres",
        "/api/recommendations/actors"
    ]
    const invalidQueries = [
        "page=0",
        "page=abc",
        "page=100001",
        "limit=0",
        "limit=51",
        "limit=abc",
        "mediaType=anime",
        "type=documentary"
    ]

    for (const endpoint of endpoints) {
        for (const query of invalidQueries) {
            const invalid = await apiFetch(`${endpoint}?${query}`, { token })

            assert.equal(invalid.response.status, 400, `${endpoint}?${query}`)
            assert.equal(invalid.body.success, false)
            assert.equal(invalid.body.statuscode, 400)
        }
    }

    assert.equal(tmdbCalls.length, callsBeforeValidation)
    assert.deepEqual(profileFindCounts, {
        diary: 0,
        favourite: 0,
        history: 0
    })

    const maxLimit = await apiFetch(
        "/api/recommendations/because-you-watched?limit=50&type=movie",
        { token }
    )

    assert.equal(maxLimit.response.status, 200)
    assert.equal(maxLimit.body.data.pagination.limit, 50)
    assert.equal(maxLimit.body.data.filters.mediaType, "movie")
})

test("sections are cached per user and invalidated by diary, favourite and watch-history changes", async () => {
    // Per-user caching and section-key isolation.
    const c1Seed = nextMediaId()
    const c1Candidate = nextMediaId()
    const c2Seed = nextMediaId()
    const c2Candidate = nextMediaId()
    const c1ExtraSeed = nextMediaId()
    const c1ExtraCandidate = nextMediaId()
    const cGenre = nextGenre("movie")

    addDiary({ user: USER_C, tmdbId: c1Seed, title: "C1 Seed", genres: [cGenre] })
    addDiary({ user: USER_C2, tmdbId: c2Seed, title: "C2 Seed" })
    fixture.recommendations[`movie:${c1Seed}`] = [rawMovie(c1Candidate, { genre_ids: [cGenre.id] })]
    fixture.recommendations[`movie:${c2Seed}`] = [rawMovie(c2Candidate)]

    resetProfileCounts()

    const c1First = await apiFetch("/api/recommendations?limit=5", {
        token: signToken(USER_C)
    })

    assert.equal(c1First.response.status, 200)
    assert.deepEqual(
        c1First.body.data.items.map((item) => item.tmdbId),
        [c1Candidate]
    )
    assert.equal(profileFindCounts.diary, 1)
    assert.equal(profileFindCounts.favourite, 1)
    assert.equal(profileFindCounts.history, 1)

    // Change the database directly without going through a mutation endpoint.
    // A cache hit must keep serving the previously computed section.
    addDiary({
        user: USER_C,
        tmdbId: c1ExtraSeed,
        title: "C1 Extra Seed",
        watchedAt: "2024-03-01T12:00:00.000Z"
    })
    fixture.recommendations[`movie:${c1ExtraSeed}`] = [rawMovie(c1ExtraCandidate)]

    const c1Cached = await apiFetch("/api/recommendations?limit=5", {
        token: signToken(USER_C)
    })

    assert.equal(c1Cached.response.status, 200)
    assert.deepEqual(
        c1Cached.body.data.items.map((item) => item.tmdbId),
        [c1Candidate]
    )
    assert.equal(profileFindCounts.diary, 1)

    const c1PageTwo = await apiFetch("/api/recommendations?limit=5&page=2", {
        token: signToken(USER_C)
    })

    assert.equal(c1PageTwo.response.status, 200)
    assert.equal(c1PageTwo.body.data.pagination.page, 2)
    assert.equal(c1PageTwo.body.data.filters.limit, 5)
    assert.equal(profileFindCounts.diary, 1, "Profile cache is reused across section keys")

    const c1Tv = await apiFetch("/api/recommendations?limit=5&mediaType=tv", {
        token: signToken(USER_C)
    })

    assert.equal(c1Tv.response.status, 200)
    assert.equal(c1Tv.body.data.filters.mediaType, "tv")

    const c2First = await apiFetch("/api/recommendations?limit=5", {
        token: signToken(USER_C2)
    })

    assert.equal(c2First.response.status, 200)
    assert.deepEqual(
        c2First.body.data.items.map((item) => item.tmdbId),
        [c2Candidate]
    )
    assert.equal(profileFindCounts.diary, 2, "Each user has an isolated profile")

    const c1StillCached = await apiFetch("/api/recommendations?limit=5", {
        token: signToken(USER_C)
    })

    assert.deepEqual(
        c1StillCached.body.data.items.map((item) => item.tmdbId),
        [c1Candidate]
    )
    assert.equal(profileFindCounts.diary, 2)

    // Diary create, update and delete invalidate recommendations.
    const dMovie = nextMediaId()
    const dCandidate = nextMediaId()
    const dGenre = nextGenre("movie")
    const dActor = nextMediaId()

    const dPrime = await apiFetch("/api/recommendations?limit=5", {
        token: signToken(USER_D)
    })

    assert.equal(dPrime.response.status, 200)
    assert.equal(dPrime.body.data.meta.fallback, true)

    setDetail("movie", dMovie, {
        title: "Fresh Diary Movie",
        genres: [dGenre],
        cast: [{ id: dActor, name: "Fresh Actor" }]
    })
    fixture.recommendations[`movie:${dMovie}`] = [
        rawMovie(dCandidate, { genre_ids: [dGenre.id] })
    ]
    resetProfileCounts()

    const created = await apiFetch("/diary", {
        method: "POST",
        token: signToken(USER_D),
        body: {
            mediaType: "movie",
            tmdbId: dMovie,
            watchedAt: "2024-05-01",
            timezoneOffsetMinutes: 0
        }
    })

    assert.equal(created.response.status, 201)
    assert.equal(profileFindCounts.diary, 0)

    const dAfterCreate = await apiFetch("/api/recommendations?limit=5", {
        token: signToken(USER_D)
    })

    assert.equal(dAfterCreate.response.status, 200)
    assert.equal(dAfterCreate.body.data.meta.fallback, false)
    assert.ok(dAfterCreate.body.data.items.some((item) => item.tmdbId === dCandidate))
    assert.equal(profileFindCounts.diary, 1)

    const entryId = created.body.data.id

    const patched = await apiFetch(`/diary/${entryId}`, {
        method: "PATCH",
        token: signToken(USER_D),
        body: { watchedAt: "2024-06-01", timezoneOffsetMinutes: 0 }
    })

    assert.equal(patched.response.status, 200)

    const dAfterPatch = await apiFetch("/api/recommendations?limit=5", {
        token: signToken(USER_D)
    })

    assert.equal(dAfterPatch.response.status, 200)
    assert.ok(dAfterPatch.body.data.items.some((item) => item.tmdbId === dCandidate))
    assert.equal(profileFindCounts.diary, 2)

    const deleted = await apiFetch(`/diary/${entryId}`, {
        method: "DELETE",
        token: signToken(USER_D)
    })

    assert.equal(deleted.response.status, 200)

    const dAfterDelete = await apiFetch("/api/recommendations?limit=5", {
        token: signToken(USER_D)
    })

    assert.equal(dAfterDelete.response.status, 200)
    assert.equal(dAfterDelete.body.data.meta.fallback, true)
    assert.equal(dAfterDelete.body.data.meta.reason, "no-activity")
    assert.equal(profileFindCounts.diary, 3)

    // Favourite add and remove invalidate recommendations.
    const eFav = nextMediaId()
    const eCandidate = nextMediaId()
    const eGenre = nextGenre("movie")
    const eToken = signToken(USER_E)

    const ePrime = await apiFetch("/api/recommendations/favourites", { token: eToken })

    assert.equal(ePrime.response.status, 200)
    assert.equal(ePrime.body.data.meta.emptyReason, "no-favourites")

    setDetail("movie", eFav, {
        title: "Added Favourite",
        genres: [eGenre],
        cast: [{ id: nextMediaId(), name: "Fav Star" }]
    })
    fixture.recommendations[`movie:${eFav}`] = [
        rawMovie(eCandidate, { genre_ids: [eGenre.id] })
    ]
    resetProfileCounts()

    const added = await apiFetch("/favourites", {
        method: "POST",
        token: eToken,
        body: { mediaType: "movie", movieId: eFav }
    })

    assert.equal(added.response.status, 200)

    const eAfterAdd = await apiFetch("/api/recommendations/favourites", { token: eToken })

    assert.equal(eAfterAdd.response.status, 200)
    assert.deepEqual(
        eAfterAdd.body.data.items.map((item) => item.tmdbId),
        [eCandidate]
    )
    assert.equal(profileFindCounts.favourite, 1)

    const removed = await apiFetch(`/favourites/movie/${eFav}`, {
        method: "DELETE",
        token: eToken
    })

    assert.equal(removed.response.status, 200)

    const eAfterRemove = await apiFetch("/api/recommendations/favourites", { token: eToken })

    assert.equal(eAfterRemove.response.status, 200)
    assert.equal(eAfterRemove.body.data.items.length, 0)
    assert.equal(eAfterRemove.body.data.meta.emptyReason, "no-favourites")
    assert.equal(profileFindCounts.favourite, 2)

    // Watch-history update and delete invalidate recommendations.
    const wMovie = nextMediaId()
    const wCandidate = nextMediaId()
    const wGenre = nextGenre("movie")
    const wToken = signToken(USER_W)

    const wPrime = await apiFetch("/api/recommendations/genres", { token: wToken })

    assert.equal(wPrime.response.status, 200)
    assert.equal(wPrime.body.data.meta.fallback, true)
    assert.equal(wPrime.body.data.meta.reason, "no-genres")

    setDetail("movie", wMovie, {
        title: "History Movie",
        genres: [wGenre]
    })
    fixture.discoverMovies[wGenre.id] = [
        rawMovie(wCandidate, { genre_ids: [wGenre.id] })
    ]
    resetProfileCounts()

    const historyUpdated = await apiFetch("/watch-history", {
        method: "PUT",
        token: wToken,
        body: { movieId: wMovie, progress: 45 }
    })

    assert.equal(historyUpdated.response.status, 200)

    const wAfterUpdate = await apiFetch("/api/recommendations/genres", { token: wToken })

    assert.equal(wAfterUpdate.response.status, 200)
    assert.equal(wAfterUpdate.body.data.meta.fallback, false)
    assert.deepEqual(
        wAfterUpdate.body.data.items.map((item) => item.tmdbId),
        [wCandidate]
    )
    assert.equal(profileFindCounts.history, 1)

    const historyDeleted = await apiFetch(`/watch-history/${wMovie}`, {
        method: "DELETE",
        token: wToken
    })

    assert.equal(historyDeleted.response.status, 200)

    const wAfterDelete = await apiFetch("/api/recommendations/genres", { token: wToken })

    assert.equal(wAfterDelete.response.status, 200)
    assert.equal(wAfterDelete.body.data.meta.fallback, true)
    assert.equal(wAfterDelete.body.data.meta.reason, "no-genres")
    assert.equal(profileFindCounts.history, 2)
})
