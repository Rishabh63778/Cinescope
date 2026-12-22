import test, { after, before, beforeEach } from "node:test"
import assert from "node:assert/strict"
import mongoose from "mongoose"

process.env.TMDB_ACCESS_TOKEN = "test-tmdb-token"
process.env.TMDB_BASE_URL = "https://tmdb.test/3"
process.env.TMDB_IMAGE_BASE_URL = "https://images.test/t/p/"
process.env.TMDB_LANGUAGE = "en-US"

const { diaryEntry } = await import("../src/models/diary.models.js")
const {
    annotateEntries,
    createDiaryEntryForUser,
    deleteDiaryEntryForUser,
    getDiaryEntryForUser,
    getDiaryStatusForUser,
    getMonthlyStats,
    getOverallStats,
    getWatchedTitlesForUser,
    getYearlyStats,
    listDiaryEntriesForUser,
    updateDiaryEntryForUser
} = await import("../src/services/diary.service.js")

const USER_A = "507f1f77bcf86cd799439011"
const USER_B = "507f1f77bcf86cd799439012"
const USER_C = "507f1f77bcf86cd799439013"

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

let documents = []
let idCounter = 0
let fetchCalls = []
let fetchHandler = null
let aggregateHandler = async () => []
let aggregateCalls = []

const makeId = (value) => value.toString(16).padStart(24, "0")

const nextId = () => {
    idCounter += 1
    return makeId(idCounter)
}

const date = (iso) => new Date(iso)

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

const cloneDoc = (doc) => ({ ...doc })

const seedEntries = (entries) => {
    entries.forEach((entry) => {
        const id = entry._id || nextId()
        documents.push({
            createdAt: date("2026-01-01T00:00:00.000Z"),
            updatedAt: date("2026-01-01T00:00:00.000Z"),
            ...entry,
            _id: id
        })
    })
}

const jsonResponse = (payload) => ({
    ok: true,
    status: 200,
    json: async () => payload
})

const defaultFetchHandler = (url) => {
    if (url.includes("/tv/")) {
        return jsonResponse({
            id: 550,
            name: "TV Snapshot Show",
            first_air_date: "2018-04-01",
            poster_path: "/tv-poster.jpg",
            genres: [{ id: 18, name: "Drama" }],
            aggregate_credits: {
                cast: [
                    { id: 21, name: "TV Actor", profile_path: "/tv-actor.jpg", order: 0 }
                ]
            }
        })
    }

    return jsonResponse({
        id: 550,
        title: "Fight Club",
        poster_path: "/poster.jpg",
        release_date: "1999-10-15",
        genres: [
            { id: 18, name: "Drama" },
            { id: 53, name: "Thriller" }
        ],
        credits: {
            cast: [
                { id: 11, name: "Actor One", profile_path: "/actor-one.jpg", order: 0 },
                { id: 12, name: "Actor Two", profile_path: null, order: 1 }
            ]
        }
    })
}

before(() => {
    globalThis.fetch = async (url, options) => {
        fetchCalls.push({ url: String(url), options })

        if (!fetchHandler) {
            throw new Error(`Unexpected TMDB request: ${url}`)
        }

        return fetchHandler(String(url), options)
    }

    diaryEntry.findOne = (filter) => createQuery((state) => {
        const rows = sortDocuments(
            documents.filter((doc) => matchesFilter(doc, filter)),
            state.sortSpec
        )

        return rows[0] ? cloneDoc(rows[0]) : null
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

        return rows.map(cloneDoc)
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
        return cloneDoc(created)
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
        return cloneDoc(updated)
    }

    diaryEntry.findOneAndDelete = async (filter) => {
        const index = documents.findIndex((doc) => matchesFilter(doc, filter))

        if (index === -1) return null

        const [deleted] = documents.splice(index, 1)
        return cloneDoc(deleted)
    }

    diaryEntry.aggregate = async (pipeline) => {
        aggregateCalls.push(pipeline)
        return aggregateHandler(pipeline)
    }
})

beforeEach(() => {
    documents = []
    idCounter = 0
    fetchCalls = []
    aggregateCalls = []
    fetchHandler = defaultFetchHandler
    aggregateHandler = async () => []
})

after(() => {
    Object.assign(diaryEntry, originalModelMethods)
    globalThis.fetch = originalFetch
})

test("createDiaryEntryForUser logs a movie with a compact TMDB snapshot", async () => {
    const watchedAt = date("2026-01-10T12:00:00.000Z")
    const entry = await createDiaryEntryForUser({
        userId: USER_A,
        mediaType: "movie",
        tmdbId: 550,
        watchedAt
    })

    assert.equal(fetchCalls.length, 1)
    assert.match(fetchCalls[0].url, /\/movie\/550\?append_to_response=credits&language=en-US$/)
    assert.equal(documents.length, 1)

    const stored = documents[0]

    assert.equal(stored.user, USER_A)
    assert.equal(stored.mediaType, "movie")
    assert.equal(stored.tmdbId, 550)
    assert.equal(stored.watchedAt.toISOString(), "2026-01-10T12:00:00.000Z")
    assert.equal(stored.title, "Fight Club")
    assert.equal(stored.posterPath, "/poster.jpg")
    assert.equal(stored.releaseDate, "1999-10-15")
    assert.deepEqual(stored.genres, [
        { id: 18, name: "Drama" },
        { id: 53, name: "Thriller" }
    ])
    assert.ok(stored.cast.every((member) => !("profileUrl" in member)))
    assert.deepEqual(stored.cast, [
        { id: 11, name: "Actor One", profilePath: "/actor-one.jpg", order: 0 },
        { id: 12, name: "Actor Two", profilePath: null, order: 1 }
    ])

    assert.equal(entry.id, stored._id)
    assert.equal(entry.tmdbId, 550)
    assert.equal(entry.mediaType, "movie")
    assert.equal(entry.title, "Fight Club")
    assert.equal(entry.posterUrl, "https://images.test/t/p/w500/poster.jpg")
    assert.equal(entry.releaseDate, "1999-10-15")
    assert.deepEqual(entry.genres, [
        { id: 18, name: "Drama" },
        { id: 53, name: "Thriller" }
    ])
    assert.deepEqual(entry.cast, [
        {
            id: 11,
            name: "Actor One",
            profilePath: "/actor-one.jpg",
            profileUrl: "https://images.test/t/p/w185/actor-one.jpg",
            order: 0
        },
        {
            id: 12,
            name: "Actor Two",
            profilePath: null,
            profileUrl: null,
            order: 1
        }
    ])
    assert.equal(entry.watchedAt, "2026-01-10T12:00:00.000Z")
    assert.equal(entry.watchedDate, "2026-01-10")
    assert.equal(entry.watchNumber, 1)
    assert.equal(entry.isRewatch, false)
    assert.equal(entry.titleWatchCount, 1)
})

test("rewatches reuse the newest stored snapshot without calling TMDB again", async () => {
    seedEntries([{
        _id: makeId(100),
        user: USER_A,
        mediaType: "movie",
        tmdbId: 550,
        watchedAt: date("2026-01-10T12:00:00.000Z"),
        title: "Stored Title",
        posterPath: "/stored.jpg",
        releaseDate: "1999-10-15",
        genres: [{ id: 18, name: "Drama" }],
        cast: [{ id: 11, name: "Stored Actor", profilePath: "/stored-actor.jpg", order: 0 }]
    }])

    let fetchCallsDuringCreate = 0

    fetchHandler = () => {
        fetchCallsDuringCreate += 1
        throw new Error("TMDB must not be called when a snapshot exists")
    }

    const entry = await createDiaryEntryForUser({
        userId: USER_A,
        mediaType: "movie",
        tmdbId: 550,
        watchedAt: date("2026-02-20T12:00:00.000Z")
    })

    assert.equal(fetchCallsDuringCreate, 0)
    assert.equal(fetchCalls.length, 0)
    assert.equal(documents.length, 2)

    const stored = documents[1]

    assert.equal(stored.title, "Stored Title")
    assert.equal(stored.posterPath, "/stored.jpg")
    assert.deepEqual(stored.genres, [{ id: 18, name: "Drama" }])
    assert.deepEqual(stored.cast, [{
        id: 11,
        name: "Stored Actor",
        profilePath: "/stored-actor.jpg",
        order: 0
    }])

    assert.equal(entry.watchNumber, 2)
    assert.equal(entry.isRewatch, true)
    assert.equal(entry.titleWatchCount, 2)
    assert.equal(entry.watchedDate, "2026-02-20")
})

test("movie and TV snapshots and watch numbering are isolated by media type", async () => {
    await createDiaryEntryForUser({
        userId: USER_A,
        mediaType: "movie",
        tmdbId: 550,
        watchedAt: date("2026-01-10T12:00:00.000Z")
    })

    fetchCalls = []

    const tvEntry = await createDiaryEntryForUser({
        userId: USER_A,
        mediaType: "tv",
        tmdbId: 550,
        watchedAt: date("2026-01-12T12:00:00.000Z")
    })

    assert.equal(fetchCalls.length, 1)
    assert.match(fetchCalls[0].url, /\/tv\/550\?append_to_response=aggregate_credits&language=en-US$/)
    assert.equal(tvEntry.mediaType, "tv")
    assert.equal(tvEntry.title, "TV Snapshot Show")
    assert.equal(tvEntry.releaseDate, "2018-04-01")
    assert.deepEqual(tvEntry.genres, [{ id: 18, name: "Drama" }])
    assert.equal(tvEntry.cast[0].name, "TV Actor")
    assert.equal(tvEntry.watchNumber, 1)
    assert.equal(tvEntry.titleWatchCount, 1)

    const movieAgain = await createDiaryEntryForUser({
        userId: USER_A,
        mediaType: "movie",
        tmdbId: 550,
        watchedAt: date("2026-01-20T12:00:00.000Z")
    })

    assert.equal(fetchCalls.length, 1)
    assert.equal(movieAgain.watchNumber, 2)
    assert.equal(movieAgain.titleWatchCount, 2)
    assert.equal(tvEntry.titleWatchCount, 1)
})

test("updateDiaryEntryForUser checks ownership and recomputes watch numbering", async () => {
    const entryOne = makeId(201)
    const entryTwo = makeId(202)
    const otherUserEntry = makeId(203)

    seedEntries([
        {
            _id: entryOne,
            user: USER_A,
            mediaType: "movie",
            tmdbId: 100,
            watchedAt: date("2026-01-01T12:00:00.000Z"),
            title: "Movie One"
        },
        {
            _id: entryTwo,
            user: USER_A,
            mediaType: "movie",
            tmdbId: 100,
            watchedAt: date("2026-01-20T12:00:00.000Z"),
            title: "Movie One"
        },
        {
            _id: otherUserEntry,
            user: USER_B,
            mediaType: "movie",
            tmdbId: 100,
            watchedAt: date("2026-01-15T12:00:00.000Z"),
            title: "Movie One"
        }
    ])

    fetchHandler = null

    const updated = await updateDiaryEntryForUser(
        USER_A,
        entryOne,
        date("2026-02-01T12:00:00.000Z")
    )

    assert.equal(updated.id, entryOne)
    assert.equal(updated.watchedDate, "2026-02-01")
    assert.equal(updated.watchNumber, 2)
    assert.equal(updated.isRewatch, true)
    assert.equal(updated.titleWatchCount, 2)
    assert.equal(entryTwo, makeId(202))
    assert.equal(documents.find((doc) => doc._id === entryOne).watchedAt.toISOString(),
        "2026-02-01T12:00:00.000Z")
    assert.equal(
        documents.find((doc) => doc._id === otherUserEntry).watchedAt.toISOString(),
        "2026-01-15T12:00:00.000Z"
    )

    await assert.rejects(
        updateDiaryEntryForUser(USER_A, otherUserEntry, date("2026-02-02T12:00:00.000Z")),
        (error) => error.statusCode === 404 && error.message === "Diary entry not found"
    )
    await assert.rejects(
        updateDiaryEntryForUser(USER_A, makeId(999), date("2026-02-02T12:00:00.000Z")),
        (error) => error.statusCode === 404
    )
    assert.equal(
        documents.find((doc) => doc._id === otherUserEntry).watchedAt.toISOString(),
        "2026-01-15T12:00:00.000Z"
    )
})

test("deleteDiaryEntryForUser removes only owned entries and reports remaining watches", async () => {
    const ownOne = makeId(301)
    const ownTwo = makeId(302)
    const otherOwned = makeId(303)

    seedEntries([
        {
            _id: ownOne,
            user: USER_A,
            mediaType: "tv",
            tmdbId: 200,
            watchedAt: date("2026-01-01T12:00:00.000Z"),
            title: "Show Two"
        },
        {
            _id: ownTwo,
            user: USER_A,
            mediaType: "tv",
            tmdbId: 200,
            watchedAt: date("2026-01-05T12:00:00.000Z"),
            title: "Show Two"
        },
        {
            _id: otherOwned,
            user: USER_B,
            mediaType: "tv",
            tmdbId: 200,
            watchedAt: date("2026-01-03T12:00:00.000Z"),
            title: "Show Two"
        }
    ])

    fetchHandler = null

    const firstDelete = await deleteDiaryEntryForUser(USER_A, ownOne)

    assert.deepEqual(firstDelete, {
        id: ownOne,
        entryId: ownOne,
        title: "Show Two",
        mediaType: "tv",
        tmdbId: 200,
        remainingWatchCount: 1,
        isWatched: true
    })
    assert.equal(documents.length, 2)

    await assert.rejects(
        deleteDiaryEntryForUser(USER_A, otherOwned),
        (error) => error.statusCode === 404 && error.message === "Diary entry not found"
    )
    assert.equal(documents.length, 2)

    const secondDelete = await deleteDiaryEntryForUser(USER_A, ownTwo)

    assert.equal(secondDelete.remainingWatchCount, 0)
    assert.equal(secondDelete.isWatched, false)
    assert.equal(documents.length, 1)
    assert.equal(documents[0]._id, otherOwned)
})

test("getDiaryEntryForUser returns an annotated owned entry or a 404", async () => {
    const entryId = makeId(401)

    seedEntries([
        {
            _id: entryId,
            user: USER_A,
            mediaType: "movie",
            tmdbId: 401,
            watchedAt: date("2026-04-01T12:00:00.000Z"),
            title: "Owned Movie"
        },
        {
            _id: makeId(402),
            user: USER_B,
            mediaType: "movie",
            tmdbId: 401,
            watchedAt: date("2026-04-02T12:00:00.000Z"),
            title: "Owned Movie"
        }
    ])

    const entry = await getDiaryEntryForUser(USER_A, entryId)

    assert.equal(entry.id, entryId)
    assert.equal(entry.watchNumber, 1)
    assert.equal(entry.titleWatchCount, 1)

    await assert.rejects(
        getDiaryEntryForUser(USER_A, makeId(402)),
        (error) => error.statusCode === 404 && error.message === "Diary entry not found"
    )
})

test("getDiaryStatusForUser returns newest-first entries and rewatch details", async () => {
    seedEntries([
        {
            _id: makeId(501),
            user: USER_A,
            mediaType: "movie",
            tmdbId: 300,
            watchedAt: date("2026-01-01T12:00:00.000Z"),
            title: "Status Movie"
        },
        {
            _id: makeId(502),
            user: USER_A,
            mediaType: "movie",
            tmdbId: 300,
            watchedAt: date("2026-03-01T12:00:00.000Z"),
            title: "Status Movie"
        },
        {
            _id: makeId(503),
            user: USER_A,
            mediaType: "tv",
            tmdbId: 300,
            watchedAt: date("2026-01-15T12:00:00.000Z"),
            title: "Status Show"
        },
        {
            _id: makeId(504),
            user: USER_B,
            mediaType: "movie",
            tmdbId: 300,
            watchedAt: date("2026-01-08T12:00:00.000Z"),
            title: "Status Movie"
        }
    ])

    fetchHandler = null

    const movieStatus = await getDiaryStatusForUser(USER_A, "movie", 300)

    assert.equal(movieStatus.mediaType, "movie")
    assert.equal(movieStatus.tmdbId, 300)
    assert.equal(movieStatus.isWatched, true)
    assert.equal(movieStatus.watchCount, 2)
    assert.equal(movieStatus.hasRewatches, true)
    assert.equal(movieStatus.lastWatchedAt, "2026-03-01T12:00:00.000Z")
    assert.equal(movieStatus.lastWatchedDate, "2026-03-01")
    assert.deepEqual(
        movieStatus.entries.map((entry) => ({
            id: entry.id,
            date: entry.watchedDate,
            watchNumber: entry.watchNumber,
            isRewatch: entry.isRewatch,
            titleWatchCount: entry.titleWatchCount
        })),
        [
            { id: makeId(502), date: "2026-03-01", watchNumber: 2, isRewatch: true, titleWatchCount: 2 },
            { id: makeId(501), date: "2026-01-01", watchNumber: 1, isRewatch: false, titleWatchCount: 2 }
        ]
    )

    const tvStatus = await getDiaryStatusForUser(USER_A, "tv", 300)

    assert.equal(tvStatus.watchCount, 1)
    assert.equal(tvStatus.hasRewatches, false)
    assert.equal(tvStatus.lastWatchedDate, "2026-01-15")
    assert.equal(tvStatus.entries[0].watchNumber, 1)
    assert.equal(tvStatus.entries[0].titleWatchCount, 1)

    const unwatched = await getDiaryStatusForUser(USER_A, "movie", 999)

    assert.deepEqual(unwatched, {
        mediaType: "movie",
        tmdbId: 999,
        isWatched: false,
        watchCount: 0,
        hasRewatches: false,
        lastWatchedAt: null,
        lastWatchedDate: null,
        entries: []
    })
})

test("listDiaryEntriesForUser filters, sorts and paginates only the user's entries", async () => {
    seedEntries([
        {
            _id: makeId(601),
            user: USER_A,
            mediaType: "movie",
            tmdbId: 1,
            watchedAt: date("2026-01-01T12:00:00.000Z"),
            title: "Movie One"
        },
        {
            _id: makeId(602),
            user: USER_A,
            mediaType: "movie",
            tmdbId: 1,
            watchedAt: date("2026-02-01T12:00:00.000Z"),
            title: "Movie One"
        },
        {
            _id: makeId(603),
            user: USER_A,
            mediaType: "tv",
            tmdbId: 2,
            watchedAt: date("2026-01-15T12:00:00.000Z"),
            title: "Show Two"
        },
        {
            _id: makeId(604),
            user: USER_A,
            mediaType: "movie",
            tmdbId: 3,
            watchedAt: date("2026-03-01T12:00:00.000Z"),
            title: "Movie Three"
        },
        {
            _id: makeId(605),
            user: USER_A,
            mediaType: "tv",
            tmdbId: 2,
            watchedAt: date("2026-02-20T12:00:00.000Z"),
            title: "Show Two"
        },
        {
            _id: makeId(606),
            user: USER_B,
            mediaType: "movie",
            tmdbId: 1,
            watchedAt: date("2026-04-01T12:00:00.000Z"),
            title: "Movie One"
        }
    ])

    fetchHandler = null

    const newestPageOne = await listDiaryEntriesForUser(USER_A, {
        mediaType: null,
        sort: "newest",
        page: 1,
        limit: 2,
        skip: 0
    })

    assert.deepEqual(newestPageOne.pagination, {
        page: 1,
        limit: 2,
        total: 5,
        totalPages: 3,
        hasMore: true
    })
    assert.deepEqual(
        newestPageOne.entries.map((entry) => entry.id),
        [makeId(604), makeId(605)]
    )
    assert.equal(newestPageOne.entries[0].watchNumber, 1)
    assert.equal(newestPageOne.entries[0].titleWatchCount, 1)
    assert.equal(newestPageOne.entries[1].watchNumber, 2)
    assert.equal(newestPageOne.entries[1].isRewatch, true)
    assert.equal(newestPageOne.entries[1].titleWatchCount, 2)

    const newestPageThree = await listDiaryEntriesForUser(USER_A, {
        mediaType: null,
        sort: "newest",
        page: 3,
        limit: 2,
        skip: 4
    })

    assert.deepEqual(
        newestPageThree.entries.map((entry) => entry.id),
        [makeId(601)]
    )
    assert.deepEqual(newestPageThree.pagination, {
        page: 3,
        limit: 2,
        total: 5,
        totalPages: 3,
        hasMore: false
    })

    const moviesOldest = await listDiaryEntriesForUser(USER_A, {
        mediaType: "movie",
        sort: "oldest",
        page: 1,
        limit: 10,
        skip: 0
    })

    assert.deepEqual(
        moviesOldest.entries.map((entry) => entry.id),
        [makeId(601), makeId(602), makeId(604)]
    )
    assert.deepEqual(
        moviesOldest.entries.map((entry) => entry.watchNumber),
        [1, 2, 1]
    )
    assert.equal(moviesOldest.pagination.total, 3)
    assert.equal(moviesOldest.pagination.totalPages, 1)
    assert.equal(moviesOldest.pagination.hasMore, false)

    const tvNewest = await listDiaryEntriesForUser(USER_A, {
        mediaType: "tv",
        sort: "newest",
        page: 1,
        limit: 20,
        skip: 0
    })

    assert.deepEqual(
        tvNewest.entries.map((entry) => entry.id),
        [makeId(605), makeId(603)]
    )
    assert.deepEqual(
        tvNewest.entries.map((entry) => entry.watchNumber),
        [2, 1]
    )

    const noHistory = await listDiaryEntriesForUser(USER_C, {
        mediaType: null,
        sort: "newest",
        page: 1,
        limit: 20,
        skip: 0
    })

    assert.deepEqual(noHistory, {
        entries: [],
        pagination: {
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 0,
            hasMore: false
        }
    })
})

test("annotateEntries handles same-date ties and entries without bucket data", async () => {
    const entries = [
        {
            _id: makeId(703),
            mediaType: "movie",
            tmdbId: 7,
            watchedAt: date("2026-05-01T12:00:00.000Z"),
            title: "Tie Movie"
        },
        {
            _id: makeId(701),
            mediaType: "movie",
            tmdbId: 7,
            watchedAt: date("2026-05-01T12:00:00.000Z"),
            title: "Tie Movie"
        },
        {
            _id: makeId(702),
            mediaType: "tv",
            tmdbId: 8,
            watchedAt: date("2026-05-01T12:00:00.000Z"),
            title: "Missing Bucket Show"
        }
    ]
    const annotated = await annotateEntries(USER_A, entries, {
        titleDocuments: [entries[0], entries[1]]
    })

    assert.deepEqual(annotated.map((entry) => entry.id), [
        makeId(703),
        makeId(701),
        makeId(702)
    ])
    assert.deepEqual(
        annotated.map((entry) => entry.watchNumber),
        [2, 1, null]
    )
    assert.deepEqual(
        annotated.map((entry) => entry.isRewatch),
        [true, false, false]
    )
    assert.deepEqual(
        annotated.map((entry) => entry.titleWatchCount),
        [2, 2, null]
    )
})

test("getWatchedTitlesForUser aggregates watched titles with safe poster URLs", async () => {
    aggregateHandler = async (pipeline) => {
        const match = pipeline[0].$match

        assert.ok(match.user instanceof mongoose.Types.ObjectId)
        assert.equal(String(match.user), USER_A)
        assert.equal(pipeline.at(-1).$limit, 2001)

        return [
            {
                _id: { mediaType: "movie", tmdbId: 550 },
                title: "Fight Club",
                posterPath: "/poster.jpg",
                releaseDate: "1999-10-15",
                lastWatchedAt: date("2026-03-01T12:00:00.000Z"),
                watchCount: 2
            },
            {
                _id: { mediaType: "tv", tmdbId: 1396 },
                title: "Breaking Bad",
                posterPath: "//evil.example/poster.jpg",
                releaseDate: null,
                lastWatchedAt: date("2026-02-01T12:00:00.000Z"),
                watchCount: 1
            }
        ]
    }

    const watched = await getWatchedTitlesForUser(USER_A)

    assert.equal(watched.count, 2)
    assert.equal(watched.truncated, false)
    assert.deepEqual(watched.items, [
        {
            mediaType: "movie",
            tmdbId: 550,
            title: "Fight Club",
            posterPath: "/poster.jpg",
            posterUrl: "https://images.test/t/p/w500/poster.jpg",
            releaseDate: "1999-10-15",
            watchCount: 2,
            isRewatch: true,
            lastWatchedAt: "2026-03-01T12:00:00.000Z",
            lastWatchedDate: "2026-03-01"
        },
        {
            mediaType: "tv",
            tmdbId: 1396,
            title: "Breaking Bad",
            posterPath: "//evil.example/poster.jpg",
            posterUrl: null,
            releaseDate: null,
            watchCount: 1,
            isRewatch: false,
            lastWatchedAt: "2026-02-01T12:00:00.000Z",
            lastWatchedDate: "2026-02-01"
        }
    ])
    assert.equal(aggregateCalls.length, 1)

    aggregateHandler = async () => Array.from({ length: 2001 }, (_, index) => ({
        _id: { mediaType: "movie", tmdbId: index + 1 },
        title: `Movie ${index + 1}`,
        posterPath: null,
        releaseDate: null,
        lastWatchedAt: date("2026-01-01T12:00:00.000Z"),
        watchCount: 1
    }))

    const truncated = await getWatchedTitlesForUser(USER_A)

    assert.equal(truncated.count, 2000)
    assert.equal(truncated.items.length, 2000)
    assert.equal(truncated.truncated, true)
})

test("getOverallStats scopes aggregation to the user and annotates recent entries", async () => {
    seedEntries([
        {
            _id: makeId(801),
            user: USER_A,
            mediaType: "tv",
            tmdbId: 20,
            watchedAt: date("2026-02-01T12:00:00.000Z"),
            title: "Recent Show"
        },
        {
            _id: makeId(802),
            user: USER_A,
            mediaType: "movie",
            tmdbId: 10,
            watchedAt: date("2026-03-01T12:00:00.000Z"),
            title: "Recent Movie"
        },
        {
            _id: makeId(803),
            user: USER_B,
            mediaType: "movie",
            tmdbId: 10,
            watchedAt: date("2026-04-01T12:00:00.000Z"),
            title: "Other User Movie"
        }
    ])

    aggregateHandler = async (pipeline) => {
        if (pipeline.some((stage) => stage.$facet)) {
            const match = pipeline[0].$match

            assert.ok(match.user instanceof mongoose.Types.ObjectId)
            assert.equal(String(match.user), USER_A)

            const recent = sortDocuments(
                documents.filter((doc) => matchesFilter(doc, { user: USER_A })),
                { watchedAt: -1, _id: -1 }
            ).slice(0, 5)

            return [{
                summary: [{
                    totalEntries: 3,
                    movieEntries: 2,
                    tvEntries: 1,
                    titles: ["movie:10", "tv:20"],
                    movieIds: [10, null],
                    tvIds: [20, null],
                    viewingDays: ["2026-02-01", "2026-03-01"],
                    firstWatchedAt: date("2026-02-01T12:00:00.000Z"),
                    lastWatchedAt: date("2026-03-01T12:00:00.000Z")
                }],
                recent
            }]
        }

        return [{ _id: 2025 }, { _id: 2026 }]
    }

    const stats = await getOverallStats(USER_A)
    const currentYear = new Date().getUTCFullYear()
    const expectedYears = Array.from(new Set([2025, 2026, currentYear]))
        .sort((a, b) => b - a)

    assert.equal(stats.totalEntries, 3)
    assert.equal(stats.movieEntries, 2)
    assert.equal(stats.tvEntries, 1)
    assert.equal(stats.uniqueMovies, 1)
    assert.equal(stats.uniqueTvShows, 1)
    assert.equal(stats.uniqueTitles, 2)
    assert.equal(stats.totalRewatches, 1)
    assert.equal(stats.viewingDays, 2)
    assert.equal(stats.firstWatchedAt, "2026-02-01T12:00:00.000Z")
    assert.equal(stats.lastWatchedAt, "2026-03-01T12:00:00.000Z")
    assert.deepEqual(stats.availableYears, expectedYears)
    assert.deepEqual(
        stats.recentEntries.map((entry) => entry.id),
        [makeId(802), makeId(801)]
    )
    assert.equal(stats.recentEntries[0].watchNumber, 1)
    assert.equal(stats.recentEntries[1].watchNumber, 1)

    aggregateHandler = async () => []

    const empty = await getOverallStats(USER_C)

    assert.equal(empty.totalEntries, 0)
    assert.equal(empty.uniqueMovies, 0)
    assert.equal(empty.uniqueTvShows, 0)
    assert.equal(empty.totalRewatches, 0)
    assert.equal(empty.viewingDays, 0)
    assert.equal(empty.firstWatchedAt, null)
    assert.equal(empty.lastWatchedAt, null)
    assert.deepEqual(empty.recentEntries, [])
    assert.deepEqual(empty.availableYears, [currentYear])
})

test("getMonthlyStats uses UTC year boundaries and merges available years", async () => {
    let calls = 0

    aggregateHandler = async (pipeline) => {
        calls += 1

        if (pipeline[1]?.$group?._id?.$month === "$watchedAt") {
            const match = pipeline[0].$match

            assert.ok(match.user instanceof mongoose.Types.ObjectId)
            assert.equal(String(match.user), USER_A)
            assert.equal(
                match.watchedAt.$gte.toISOString(),
                "2025-01-01T00:00:00.000Z"
            )
            assert.equal(
                match.watchedAt.$lt.toISOString(),
                "2026-01-01T00:00:00.000Z"
            )

            return [
                { _id: 3, entries: 2, movies: 1, tvShows: 1 },
                { _id: 7, entries: 4, movies: 4, tvShows: 0 }
            ]
        }

        return [{ _id: 2024 }, { _id: 2025 }]
    }

    const stats = await getMonthlyStats(USER_A, 2025)
    const currentYear = new Date().getUTCFullYear()
    const expectedYears = Array.from(new Set([2024, 2025, currentYear]))
        .sort((a, b) => b - a)

    assert.equal(calls, 2)
    assert.equal(stats.year, 2025)
    assert.equal(stats.totalEntries, 6)
    assert.equal(stats.totalMovies, 5)
    assert.equal(stats.totalTvShows, 1)
    assert.equal(stats.mostActiveMonth.month, 7)
    assert.equal(stats.mostActiveMonth.label, "July")
    assert.equal(stats.mostActiveMonth.entries, 4)
    assert.equal(stats.months.length, 12)
    assert.deepEqual(stats.availableYears, expectedYears)
    assert.deepEqual(
        aggregateCalls[0][0].$match.watchedAt.$gte,
        new Date(Date.UTC(2025, 0, 1))
    )
    assert.deepEqual(
        aggregateCalls[0][0].$match.watchedAt.$lt,
        new Date(Date.UTC(2026, 0, 1))
    )

    aggregateHandler = async (pipeline) => {
        if (pipeline[1]?.$group?._id?.$month === "$watchedAt") {
            return []
        }

        return []
    }

    const empty = await getMonthlyStats(USER_C, 2020)

    assert.equal(empty.year, 2020)
    assert.equal(empty.totalEntries, 0)
    assert.equal(empty.mostActiveMonth, null)
    assert.ok(empty.months.every((month) => month.entries === 0))
    assert.deepEqual(
        empty.availableYears,
        Array.from(new Set([2020, currentYear])).sort((a, b) => b - a)
    )
})

test("getYearlyStats builds scoped statistics for a year and for all time", async () => {
    const facetResult = {
        summary: [{
            totalEntries: 5,
            movieEntries: 3,
            tvEntries: 2,
            titles: ["movie:10", "movie:11", "tv:20"],
            movieIds: [10, 11, null],
            tvIds: [20, null],
            viewingDays: ["2025-01-01", "2025-02-01"],
            firstWatchedAt: date("2025-01-01T12:00:00.000Z"),
            lastWatchedAt: date("2025-02-01T12:00:00.000Z")
        }],
        genres: [
            { _id: 28, name: "Action", titleCount: 2 },
            { _id: 18, name: "Drama", titleCount: 2 }
        ],
        actors: [
            {
                _id: 11,
                name: "Favourite Actor",
                profilePath: "/fav.jpg",
                titleCount: 2,
                entryCount: 3,
                order: 0
            }
        ],
        activeMonths: [
            { _id: 1, entries: 3 },
            { _id: 2, entries: 2 }
        ]
    }
    const seenPipelines = []

    aggregateHandler = async (pipeline) => {
        seenPipelines.push(pipeline)

        if (pipeline[1]?.$facet) {
            return [facetResult]
        }

        return [{ _id: 2025 }, { _id: 2024 }]
    }

    const yearly = await getYearlyStats(USER_A, 2025)
    const scopedPipeline = seenPipelines[0]
    const scopedMatch = scopedPipeline[0].$match
    const currentYear = new Date().getUTCFullYear()

    assert.ok(scopedMatch.user instanceof mongoose.Types.ObjectId)
    assert.equal(String(scopedMatch.user), USER_A)
    assert.equal(
        scopedMatch.watchedAt.$gte.toISOString(),
        "2025-01-01T00:00:00.000Z"
    )
    assert.equal(
        scopedMatch.watchedAt.$lt.toISOString(),
        "2026-01-01T00:00:00.000Z"
    )
    assert.equal(yearly.scope, "2025")
    assert.equal(yearly.year, 2025)
    assert.equal(yearly.isAllTime, false)
    assert.equal(yearly.totalEntries, 5)
    assert.equal(yearly.uniqueTitles, 3)
    assert.equal(yearly.totalRewatches, 2)
    assert.equal(yearly.mostActiveMonth.month, 1)
    assert.deepEqual(yearly.genres, [
        { id: 28, name: "Action", titleCount: 2, percentage: 66.7 },
        { id: 18, name: "Drama", titleCount: 2, percentage: 66.7 }
    ])
    assert.deepEqual(yearly.actors, [{
        id: 11,
        name: "Favourite Actor",
        profilePath: "/fav.jpg",
        profileUrl: "https://images.test/t/p/w185/fav.jpg",
        titleCount: 2,
        entryCount: 3,
        order: 0
    }])
    assert.deepEqual(
        yearly.availableYears,
        Array.from(new Set([2024, 2025, currentYear])).sort((a, b) => b - a)
    )

    const allTime = await getYearlyStats(USER_A, null)
    const allTimePipeline = seenPipelines[2]

    assert.equal(allTimePipeline[0].$match.watchedAt, undefined)
    assert.equal(String(allTimePipeline[0].$match.user), USER_A)
    assert.equal(allTime.scope, "all")
    assert.equal(allTime.year, null)
    assert.equal(allTime.isAllTime, true)
    assert.equal(allTime.totalEntries, 5)

    aggregateHandler = async (pipeline) => (
        pipeline[1]?.$facet ? [] : []
    )

    const empty = await getYearlyStats(USER_C, 2025)

    assert.equal(empty.scope, "2025")
    assert.equal(empty.totalEntries, 0)
    assert.equal(empty.mostActiveMonth, null)
    assert.deepEqual(empty.genres, [])
    assert.deepEqual(empty.actors, [])
    assert.ok(empty.availableYears.includes(2025))
})
