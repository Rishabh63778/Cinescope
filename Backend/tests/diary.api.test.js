import test, { after, before, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { once } from "node:events"
import jwt from "jsonwebtoken"
import mongoose from "mongoose"

process.env.CORS_ORIGIN = "http://localhost:5173"
process.env.ACCESS_TOKEN_SECRET = "test-access-token-secret"
process.env.TMDB_ACCESS_TOKEN = "test-tmdb-token"
process.env.TMDB_BASE_URL = "https://tmdb.test/3"
process.env.TMDB_IMAGE_BASE_URL = "https://images.test/t/p/"
process.env.TMDB_LANGUAGE = "en-US"

const { default: app } = await import("../src/app.js")
const { user } = await import("../src/models/user.models.js")
const { diaryEntry } = await import("../src/models/diary.models.js")

const USER_A = "507f1f77bcf86cd799439011"
const USER_B = "64b7f7b7f7b7f7b7f7b7f7b7"
const ENTRY_ONE = "507f1f77bcf86cd799439101"
const ENTRY_TWO = "507f1f77bcf86cd799439102"
const ENTRY_THREE = "507f1f77bcf86cd799439103"

const userRecords = new Map([
    [USER_A, { _id: USER_A, email: "usera@example.com", username: "usera" }],
    [USER_B, { _id: USER_B, email: "userb@example.com", username: "userb" }]
])

const originalUserFindById = user.findById
const originalModelMethods = {
    findOne: diaryEntry.findOne,
    find: diaryEntry.find,
    create: diaryEntry.create,
    findOneAndUpdate: diaryEntry.findOneAndUpdate,
    findOneAndDelete: diaryEntry.findOneAndDelete,
    countDocuments: diaryEntry.countDocuments,
    aggregate: diaryEntry.aggregate
}
const originalFetch = globalThis.fetch

let server
let baseURL
let documents = []
let idCounter = 0
let tmdbCalls = []
let tmdbHandler = null
let aggregateHandler = async () => []

const date = (iso) => new Date(iso)
const makeId = (value) => value.toString(16).padStart(24, "0")
const nextId = () => {
    idCounter += 1
    return makeId(5000 + idCounter)
}

const signToken = (userId) => jwt.sign(
    { _id: userId },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: "1h" }
)

const matchesFilter = (doc, filter = {}) => {
    for (const [key, expected] of Object.entries(filter || {})) {
        if (key === "$or") {
            if (!Array.isArray(expected) || !expected.some((part) => matchesFilter(doc, part))) {
                return false
            }

            continue
        }

        const actual = doc[key]

        if (actual instanceof Date || expected instanceof Date) {
            if (new Date(actual).getTime() !== new Date(expected).getTime()) return false
            continue
        }

        if (String(actual) !== String(expected)) return false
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

const seedEntries = (entries) => {
    entries.forEach((entry) => {
        documents.push({
            createdAt: date("2024-01-01T00:00:00.000Z"),
            updatedAt: date("2024-01-01T00:00:00.000Z"),
            ...entry
        })
    })
}

const jsonResponse = (payload) => ({
    ok: true,
    status: 200,
    json: async () => payload
})

const defaultTmdbHandler = (url) => {
    if (url.includes("/tv/")) {
        return jsonResponse({
            id: 2002,
            name: "API Show 2002",
            first_air_date: "2022-01-01",
            poster_path: "/show.jpg",
            genres: [{ id: 18, name: "Drama" }],
            aggregate_credits: {
                cast: [{ id: 2, name: "Show Actor", profile_path: "/show-actor.jpg", order: 0 }]
            }
        })
    }

    return jsonResponse({
        id: 1001,
        title: "API Movie 1001",
        poster_path: "/movie.jpg",
        release_date: "2020-06-01",
        genres: [{ id: 28, name: "Action" }],
        credits: {
            cast: [{ id: 1, name: "Movie Actor", profile_path: "/actor.jpg", order: 0 }]
        }
    })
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

const futureDateString = () => {
    const now = new Date()
    const future = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() + 2
    ))

    return future.toISOString().slice(0, 10)
}

before(async () => {
    user.findById = (id) => ({
        select: async () => userRecords.get(String(id)) || null
    })

    diaryEntry.findOne = (filter) => createQuery((state) => {
        const rows = sortDocuments(
            documents.filter((doc) => matchesFilter(doc, filter)),
            state.sortSpec
        )

        return rows[0] ? { ...rows[0] } : null
    })

    diaryEntry.find = (filter) => createQuery((state) => {
        let rows = sortDocuments(
            documents.filter((doc) => matchesFilter(doc, filter)),
            state.sortSpec
        )

        if (state.limit !== null) {
            rows = rows.slice(state.skip, state.skip + state.limit)
        } else if (state.skip) {
            rows = rows.slice(state.skip)
        }

        return rows.map((doc) => ({ ...doc }))
    })

    diaryEntry.countDocuments = async (filter) => (
        documents.filter((doc) => matchesFilter(doc, filter)).length
    )

    diaryEntry.create = async (document) => {
        const created = {
            ...document,
            _id: nextId(),
            createdAt: new Date(),
            updatedAt: new Date()
        }

        documents.push(created)
        return { ...created }
    }

    diaryEntry.findOneAndUpdate = async (filter, update) => {
        const index = documents.findIndex((doc) => matchesFilter(doc, filter))

        if (index === -1) return null

        const updated = {
            ...documents[index],
            ...(update?.$set || {}),
            updatedAt: new Date()
        }

        documents[index] = updated
        return { ...updated }
    }

    diaryEntry.findOneAndDelete = async (filter) => {
        const index = documents.findIndex((doc) => matchesFilter(doc, filter))

        if (index === -1) return null

        const [deleted] = documents.splice(index, 1)
        return { ...deleted }
    }

    diaryEntry.aggregate = async (pipeline) => aggregateHandler(pipeline)

    server = app.listen(0)
    await once(server, "listening")
    baseURL = `http://127.0.0.1:${server.address().port}`

    globalThis.fetch = async (url, options) => {
        const target = String(url)

        if (!target.startsWith("https://tmdb.test/3")) {
            return originalFetch(url, options)
        }

        tmdbCalls.push({ url: target, options })

        if (!tmdbHandler) {
            throw new Error(`Unexpected TMDB request: ${target}`)
        }

        return tmdbHandler(target, options)
    }
})

beforeEach(() => {
    documents = []
    idCounter = 0
    tmdbCalls = []
    tmdbHandler = defaultTmdbHandler
    aggregateHandler = async () => []
})

after(async () => {
    server.closeAllConnections?.()
    await new Promise((resolve) => server.close(resolve))

    globalThis.fetch = originalFetch
    user.findById = originalUserFindById
    Object.assign(diaryEntry, originalModelMethods)
})

test("every diary endpoint requires authentication", async () => {
    const endpoints = [
        ["GET", "/diary"],
        ["POST", "/diary"],
        ["GET", "/diary/stats"],
        ["GET", "/diary/stats/monthly?year=2024"],
        ["GET", "/diary/stats/yearly?year=all"],
        ["GET", "/diary/watched"],
        ["GET", "/diary/status?mediaType=movie&tmdbId=550"],
        ["GET", `/diary/${ENTRY_ONE}`],
        ["PATCH", `/diary/${ENTRY_ONE}`],
        ["DELETE", `/diary/${ENTRY_ONE}`]
    ]

    for (const [method, path] of endpoints) {
        const anonymous = await apiFetch(path, {
            method,
            body: method === "POST" || method === "PATCH" ? { watchedAt: "2024-01-01" } : undefined
        })

        assert.equal(anonymous.response.status, 401, `${method} ${path}`)
        assert.equal(anonymous.body.success, false)

        const invalid = await apiFetch(path, {
            method,
            token: "invalid-token",
            body: method === "POST" || method === "PATCH" ? { watchedAt: "2024-01-01" } : undefined
        })

        assert.equal(invalid.response.status, 401, `${method} ${path} invalid token`)
        assert.equal(invalid.body.success, false)
    }

    assert.equal(documents.length, 0)
    assert.equal(tmdbCalls.length, 0)
})

test("POST /diary creates movie, rewatch and TV entries for req.user only", async () => {
    const tokenA = signToken(USER_A)

    const first = await apiFetch("/diary", {
        method: "POST",
        token: tokenA,
        body: {
            mediaType: "movie",
            tmdbId: 1001,
            watchedAt: "2024-01-10",
            timezoneOffsetMinutes: 0,
            userId: USER_B
        }
    })

    assert.equal(first.response.status, 201)
    assert.equal(first.body.success, true)
    assert.equal(first.body.message, "Movie added to diary")
    assert.equal(first.body.data.tmdbId, 1001)
    assert.equal(first.body.data.mediaType, "movie")
    assert.equal(first.body.data.title, "API Movie 1001")
    assert.equal(first.body.data.watchedAt, "2024-01-10T12:00:00.000Z")
    assert.equal(first.body.data.watchedDate, "2024-01-10")
    assert.equal(first.body.data.watchNumber, 1)
    assert.equal(first.body.data.isRewatch, false)
    assert.equal(first.body.data.titleWatchCount, 1)
    assert.equal(documents.length, 1)
    assert.equal(documents[0].user, USER_A)
    assert.equal(documents[0].posterPath, "/movie.jpg")
    assert.equal(tmdbCalls.length, 1)
    assert.match(tmdbCalls[0].url, /\/movie\/1001\?/)

    const rewatch = await apiFetch("/diary", {
        method: "POST",
        token: tokenA,
        body: {
            mediaType: "movie",
            tmdbId: 1001,
            watchedAt: "2024-02-10"
        }
    })

    assert.equal(rewatch.response.status, 201)
    assert.equal(rewatch.body.data.watchNumber, 2)
    assert.equal(rewatch.body.data.isRewatch, true)
    assert.equal(rewatch.body.data.titleWatchCount, 2)
    assert.equal(rewatch.body.data.title, "API Movie 1001")
    assert.equal(tmdbCalls.length, 1, "Rewatches must not call TMDB again")
    assert.equal(documents.length, 2)
    assert.ok(documents.every((doc) => doc.user === USER_A))

    const tv = await apiFetch("/diary", {
        method: "POST",
        token: tokenA,
        body: {
            mediaType: "tv",
            tmdbId: 2002,
            watchedAt: "2024-03-01"
        }
    })

    assert.equal(tv.response.status, 201)
    assert.equal(tv.body.message, "TV show added to diary")
    assert.equal(tv.body.data.mediaType, "tv")
    assert.equal(tv.body.data.title, "API Show 2002")
    assert.equal(tv.body.data.releaseDate, "2022-01-01")
    assert.match(tmdbCalls[1].url, /\/tv\/2002\?/)
    assert.equal(documents[2].user, USER_A)
})

test("POST /diary rejects invalid media types, TMDB ids, dates and timezone offsets", async () => {
    tmdbHandler = null

    const invalidBodies = [
        { mediaType: "anime", tmdbId: 1001, watchedAt: "2024-01-10" },
        { mediaType: "movie", tmdbId: "abc", watchedAt: "2024-01-10" },
        { mediaType: "movie", tmdbId: 0, watchedAt: "2024-01-10" },
        { mediaType: "tv", tmdbId: -5, watchedAt: "2024-01-10" },
        { mediaType: "movie", tmdbId: 1001 },
        { mediaType: "movie", tmdbId: 1001, watchedAt: "" },
        { mediaType: "movie", tmdbId: 1001, watchedAt: "2024-02-30" },
        { mediaType: "movie", tmdbId: 1001, watchedAt: "10/01/2024" },
        { mediaType: "movie", tmdbId: 1001, watchedAt: "2099-01-01" },
        {
            mediaType: "movie",
            tmdbId: 1001,
            watchedAt: futureDateString(),
            timezoneOffsetMinutes: 0
        },
        {
            mediaType: "movie",
            tmdbId: 1001,
            watchedAt: "2024-01-10",
            timezoneOffsetMinutes: 900
        },
        {
            mediaType: "movie",
            tmdbId: 1001,
            watchedAt: "2024-01-10",
            timezoneOffsetMinutes: "abc"
        }
    ]

    for (const body of invalidBodies) {
        const { response, body: payload } = await apiFetch("/diary", {
            method: "POST",
            token: signToken(USER_A),
            body
        })

        assert.equal(response.status, 400, JSON.stringify(body))
        assert.equal(payload.success, false)
        assert.equal(payload.data, null)
    }

    assert.equal(documents.length, 0)
    assert.equal(tmdbCalls.length, 0)
})

test("GET /diary filters, sorts and paginates only the current user's entries", async () => {
    seedEntries([
        {
            _id: makeId(1),
            user: USER_A,
            mediaType: "movie",
            tmdbId: 10,
            watchedAt: date("2024-01-01T12:00:00.000Z"),
            title: "Movie Ten"
        },
        {
            _id: makeId(2),
            user: USER_A,
            mediaType: "tv",
            tmdbId: 20,
            watchedAt: date("2024-02-01T12:00:00.000Z"),
            title: "Show Twenty"
        },
        {
            _id: makeId(3),
            user: USER_A,
            mediaType: "movie",
            tmdbId: 10,
            watchedAt: date("2024-03-01T12:00:00.000Z"),
            title: "Movie Ten"
        },
        {
            _id: makeId(4),
            user: USER_B,
            mediaType: "movie",
            tmdbId: 10,
            watchedAt: date("2024-04-01T12:00:00.000Z"),
            title: "Movie Ten"
        }
    ])

    const tokenA = signToken(USER_A)
    const movies = await apiFetch("/diary?type=movie&sort=oldest&page=1&limit=2", {
        token: tokenA
    })

    assert.equal(movies.response.status, 200)
    assert.equal(movies.body.success, true)
    assert.deepEqual(
        movies.body.data.entries.map((entry) => entry.id),
        [makeId(1), makeId(3)]
    )
    assert.deepEqual(
        movies.body.data.entries.map((entry) => entry.watchNumber),
        [1, 2]
    )
    assert.deepEqual(movies.body.data.pagination, {
        page: 1,
        limit: 2,
        total: 2,
        totalPages: 1,
        hasMore: false
    })

    const tv = await apiFetch("/diary?type=tv", { token: tokenA })

    assert.equal(tv.response.status, 200)
    assert.deepEqual(
        tv.body.data.entries.map((entry) => entry.id),
        [makeId(2)]
    )
    assert.equal(tv.body.data.pagination.total, 1)

    const ownEntry = await apiFetch(`/diary/${makeId(1)}`, { token: tokenA })

    assert.equal(ownEntry.response.status, 200)
    assert.equal(ownEntry.body.data.id, makeId(1))
    assert.equal(ownEntry.body.data.watchNumber, 1)
    assert.equal(ownEntry.body.data.titleWatchCount, 2)

    const otherEntry = await apiFetch(`/diary/${makeId(4)}`, { token: tokenA })

    assert.equal(otherEntry.response.status, 404)
    assert.equal(otherEntry.body.success, false)

    const badId = await apiFetch("/diary/not-an-object-id", { token: tokenA })

    assert.equal(badId.response.status, 400)

    const badSort = await apiFetch("/diary?sort=popular", { token: tokenA })
    const badLimit = await apiFetch("/diary?limit=500", { token: tokenA })
    const badType = await apiFetch("/diary?type=anime", { token: tokenA })

    assert.equal(badSort.response.status, 400)
    assert.equal(badLimit.response.status, 400)
    assert.equal(badType.response.status, 400)
})

test("PATCH and DELETE /diary/:entryId enforce object-level ownership", async () => {
    seedEntries([
        {
            _id: ENTRY_ONE,
            user: USER_A,
            mediaType: "movie",
            tmdbId: 300,
            watchedAt: date("2024-01-01T12:00:00.000Z"),
            title: "Owned Movie"
        },
        {
            _id: ENTRY_TWO,
            user: USER_A,
            mediaType: "movie",
            tmdbId: 300,
            watchedAt: date("2024-01-10T12:00:00.000Z"),
            title: "Owned Movie"
        },
        {
            _id: ENTRY_THREE,
            user: USER_B,
            mediaType: "movie",
            tmdbId: 300,
            watchedAt: date("2024-01-05T12:00:00.000Z"),
            title: "Other Movie"
        }
    ])

    const tokenA = signToken(USER_A)

    const updated = await apiFetch(`/diary/${ENTRY_ONE}`, {
        method: "PATCH",
        token: tokenA,
        body: { watchedAt: "2024-02-01T10:30:00.000Z" }
    })

    assert.equal(updated.response.status, 200)
    assert.equal(updated.body.success, true)
    assert.equal(updated.body.message, "Movie diary entry updated")
    assert.equal(updated.body.data.id, ENTRY_ONE)
    assert.equal(updated.body.data.watchedDate, "2024-02-01")
    assert.equal(updated.body.data.watchNumber, 2)
    assert.equal(updated.body.data.isRewatch, true)
    assert.equal(updated.body.data.titleWatchCount, 2)

    const forbiddenUpdate = await apiFetch(`/diary/${ENTRY_THREE}`, {
        method: "PATCH",
        token: tokenA,
        body: { watchedAt: "2024-02-02" }
    })

    assert.equal(forbiddenUpdate.response.status, 404)
    assert.equal(forbiddenUpdate.body.success, false)
    assert.equal(
        documents.find((doc) => doc._id === ENTRY_THREE).watchedAt.toISOString(),
        "2024-01-05T12:00:00.000Z"
    )

    const invalidIdUpdate = await apiFetch("/diary/bad-id", {
        method: "PATCH",
        token: tokenA,
        body: { watchedAt: "2024-02-02" }
    })
    const futureUpdate = await apiFetch(`/diary/${ENTRY_TWO}`, {
        method: "PATCH",
        token: tokenA,
        body: { watchedAt: futureDateString(), timezoneOffsetMinutes: 0 }
    })
    const missingDateUpdate = await apiFetch(`/diary/${ENTRY_TWO}`, {
        method: "PATCH",
        token: tokenA,
        body: {}
    })

    assert.equal(invalidIdUpdate.response.status, 400)
    assert.equal(futureUpdate.response.status, 400)
    assert.equal(missingDateUpdate.response.status, 400)

    const forbiddenDelete = await apiFetch(`/diary/${ENTRY_THREE}`, {
        method: "DELETE",
        token: tokenA
    })

    assert.equal(forbiddenDelete.response.status, 404)
    assert.equal(documents.some((doc) => doc._id === ENTRY_THREE), true)

    const firstDelete = await apiFetch(`/diary/${ENTRY_TWO}`, {
        method: "DELETE",
        token: tokenA
    })

    assert.equal(firstDelete.response.status, 200)
    assert.equal(firstDelete.body.message, "Movie diary entry deleted")
    assert.deepEqual(firstDelete.body.data, {
        id: ENTRY_TWO,
        entryId: ENTRY_TWO,
        title: "Owned Movie",
        mediaType: "movie",
        tmdbId: 300,
        remainingWatchCount: 1,
        isWatched: true
    })

    const secondDelete = await apiFetch(`/diary/${ENTRY_ONE}`, {
        method: "DELETE",
        token: tokenA
    })

    assert.equal(secondDelete.response.status, 200)
    assert.equal(secondDelete.body.data.remainingWatchCount, 0)
    assert.equal(secondDelete.body.data.isWatched, false)
    assert.deepEqual(documents.map((doc) => doc._id), [ENTRY_THREE])
})

test("GET /diary/status and /diary/watched are scoped and validate parameters", async () => {
    seedEntries([
        {
            _id: makeId(11),
            user: USER_A,
            mediaType: "movie",
            tmdbId: 400,
            watchedAt: date("2024-01-01T12:00:00.000Z"),
            title: "Status Movie"
        },
        {
            _id: makeId(12),
            user: USER_A,
            mediaType: "movie",
            tmdbId: 400,
            watchedAt: date("2024-02-01T12:00:00.000Z"),
            title: "Status Movie"
        },
        {
            _id: makeId(13),
            user: USER_B,
            mediaType: "movie",
            tmdbId: 400,
            watchedAt: date("2024-03-01T12:00:00.000Z"),
            title: "Other User Movie"
        }
    ])

    const tokenA = signToken(USER_A)
    const status = await apiFetch("/diary/status?mediaType=movie&tmdbId=400", {
        token: tokenA
    })

    assert.equal(status.response.status, 200)
    assert.equal(status.body.data.isWatched, true)
    assert.equal(status.body.data.watchCount, 2)
    assert.equal(status.body.data.hasRewatches, true)
    assert.equal(status.body.data.lastWatchedDate, "2024-02-01")
    assert.deepEqual(
        status.body.data.entries.map((entry) => entry.id),
        [makeId(12), makeId(11)]
    )
    assert.deepEqual(
        status.body.data.entries.map((entry) => entry.watchNumber),
        [2, 1]
    )

    const missingType = await apiFetch("/diary/status?tmdbId=400", { token: tokenA })
    const badId = await apiFetch("/diary/status?mediaType=movie&tmdbId=abc", { token: tokenA })

    assert.equal(missingType.response.status, 400)
    assert.equal(badId.response.status, 400)

    aggregateHandler = async (pipeline) => {
        const match = pipeline[0].$match

        assert.ok(match.user instanceof mongoose.Types.ObjectId)
        assert.equal(String(match.user), USER_A)

        return [{
            _id: { mediaType: "movie", tmdbId: 400 },
            title: "Status Movie",
            posterPath: "/status.jpg",
            releaseDate: "2020-01-01",
            lastWatchedAt: date("2024-02-01T12:00:00.000Z"),
            watchCount: 2
        }]
    }

    const watched = await apiFetch("/diary/watched", { token: tokenA })

    assert.equal(watched.response.status, 200)
    assert.equal(watched.body.data.count, 1)
    assert.equal(watched.body.data.truncated, false)
    assert.deepEqual(watched.body.data.items, [{
        mediaType: "movie",
        tmdbId: 400,
        title: "Status Movie",
        posterPath: "/status.jpg",
        posterUrl: "https://images.test/t/p/w500/status.jpg",
        releaseDate: "2020-01-01",
        watchCount: 2,
        isRewatch: true,
        lastWatchedAt: "2024-02-01T12:00:00.000Z",
        lastWatchedDate: "2024-02-01"
    }])
})

test("statistics routes return overall, monthly and yearly data with validation", async () => {
    aggregateHandler = async (pipeline) => {
        const match = pipeline[0].$match
        const isFacet = Boolean(pipeline[1]?.$facet)

        if (isFacet) {
            assert.ok(match.user instanceof mongoose.Types.ObjectId)
            assert.equal(String(match.user), USER_A)

            const facet = pipeline[1].$facet

            if (facet.genres) {
                assert.equal(match.watchedAt, undefined)

                return [{
                    summary: [{
                        totalEntries: 3,
                        movieEntries: 2,
                        tvEntries: 1,
                        titles: ["movie:1", "tv:2"],
                        movieIds: [1, null],
                        tvIds: [2, null],
                        viewingDays: ["2024-01-01", "2024-02-01"],
                        firstWatchedAt: date("2024-01-01T12:00:00.000Z"),
                        lastWatchedAt: date("2024-02-01T12:00:00.000Z")
                    }],
                    genres: [{ _id: 28, name: "Action", titleCount: 2 }],
                    actors: [{
                        _id: 7,
                        name: "Star Actor",
                        profilePath: "/star.jpg",
                        titleCount: 2,
                        entryCount: 3,
                        order: 0
                    }],
                    activeMonths: [{ _id: 1, entries: 3 }]
                }]
            }

            return [{
                summary: [{
                    totalEntries: 2,
                    movieEntries: 1,
                    tvEntries: 1,
                    titles: ["movie:1", "tv:2"],
                    movieIds: [1, null],
                    tvIds: [2, null],
                    viewingDays: ["2024-01-01", "2024-02-01"],
                    firstWatchedAt: date("2024-01-01T12:00:00.000Z"),
                    lastWatchedAt: date("2024-02-01T12:00:00.000Z")
                }],
                recent: []
            }]
        }

        if (pipeline[1]?.$group?._id?.$month === "$watchedAt") {
            assert.ok(match.user instanceof mongoose.Types.ObjectId)
            assert.equal(String(match.user), USER_A)
            assert.equal(match.watchedAt.$gte.toISOString(), "2024-01-01T00:00:00.000Z")
            assert.equal(match.watchedAt.$lt.toISOString(), "2025-01-01T00:00:00.000Z")

            return [
                { _id: 1, entries: 1, movies: 1, tvShows: 0 },
                { _id: 2, entries: 1, movies: 0, tvShows: 1 }
            ]
        }

        if (pipeline[1]?.$group?._id?.$year === "$watchedAt") {
            return [{ _id: 2024 }]
        }

        return []
    }

    const tokenA = signToken(USER_A)
    const currentYear = new Date().getUTCFullYear()

    const overall = await apiFetch("/diary/stats", { token: tokenA })

    assert.equal(overall.response.status, 200)
    assert.equal(overall.body.success, true)
    assert.equal(overall.body.data.totalEntries, 2)
    assert.equal(overall.body.data.uniqueMovies, 1)
    assert.equal(overall.body.data.uniqueTvShows, 1)
    assert.equal(overall.body.data.totalRewatches, 0)
    assert.equal(overall.body.data.viewingDays, 2)
    assert.deepEqual(overall.body.data.recentEntries, [])
    assert.deepEqual(
        overall.body.data.availableYears,
        Array.from(new Set([2024, currentYear])).sort((a, b) => b - a)
    )

    const monthly = await apiFetch("/diary/stats/monthly?year=2024", { token: tokenA })

    assert.equal(monthly.response.status, 200)
    assert.equal(monthly.body.data.year, 2024)
    assert.equal(monthly.body.data.totalEntries, 2)
    assert.equal(monthly.body.data.totalMovies, 1)
    assert.equal(monthly.body.data.totalTvShows, 1)
    assert.equal(monthly.body.data.months.length, 12)
    assert.equal(monthly.body.data.mostActiveMonth.month, 1)
    assert.equal(monthly.body.data.mostActiveMonth.entries, 1)

    const yearly = await apiFetch("/diary/stats/yearly?year=all", { token: tokenA })

    assert.equal(yearly.response.status, 200)
    assert.equal(yearly.body.data.scope, "all")
    assert.equal(yearly.body.data.year, null)
    assert.equal(yearly.body.data.isAllTime, true)
    assert.equal(yearly.body.data.totalEntries, 3)
    assert.equal(yearly.body.data.totalRewatches, 1)
    assert.deepEqual(yearly.body.data.genres, [{
        id: 28,
        name: "Action",
        titleCount: 2,
        percentage: 100
    }])
    assert.equal(yearly.body.data.actors[0].name, "Star Actor")
    assert.equal(yearly.body.data.actors[0].titleCount, 2)
    assert.equal(yearly.body.data.actors[0].entryCount, 3)
    assert.equal(yearly.body.data.actors[0].profileUrl, "https://images.test/t/p/w185/star.jpg")

    const badMonthlyYear = await apiFetch("/diary/stats/monthly?year=abc", { token: tokenA })
    const allMonthly = await apiFetch("/diary/stats/monthly?year=all", { token: tokenA })
    const badYearlyYear = await apiFetch("/diary/stats/yearly?year=1899", { token: tokenA })

    assert.equal(badMonthlyYear.response.status, 400)
    assert.equal(allMonthly.response.status, 400)
    assert.equal(badYearlyYear.response.status, 400)
})
