import test from "node:test"
import assert from "node:assert/strict"

process.env.TMDB_ACCESS_TOKEN = "test-tmdb-token"
process.env.TMDB_BASE_URL = "https://tmdb.test/3"
process.env.TMDB_IMAGE_BASE_URL = "https://images.test/t/p/"
process.env.TMDB_LANGUAGE = "en-US"

const {
    DEFAULT_PAGE_LIMIT,
    MAX_PAGE_LIMIT,
    MONTHS,
    formatWatchedDate,
    getLocalDateString,
    getMonthKey,
    getMonthLabel,
    getTitleKey,
    getUtcYearBounds,
    parseDiaryFilters,
    parseDiaryYear,
    parseEntryId,
    parseMediaType,
    parseOptionalMediaType,
    parseTimezoneOffset,
    parseTmdbId,
    parseWatchedAt
} = await import("../src/utils/diary.js")
const {
    buildTmdbImageUrl,
    getDiaryMediaMetadata
} = await import("../src/services/tmdb.service.js")
const {
    assembleMonthlyStats,
    assembleOverallStats,
    assembleYearlyStats
} = await import("../src/services/diary.service.js")

const expectApiError = (fn, { status = 400, message } = {}) => {
    let error = null

    try {
        fn()
    } catch (caught) {
        error = caught
    }

    assert.ok(error, "Expected function to throw an ApiError")
    assert.equal(error.statusCode, status)

    if (message instanceof RegExp) {
        assert.match(error.message, message)
    } else if (message) {
        assert.equal(error.message, message)
    }
}

const expectRejection = async (promise, { status = 400, message } = {}) => {
    let error = null

    try {
        await promise
    } catch (caught) {
        error = caught
    }

    assert.ok(error, "Expected promise to reject with an ApiError")
    assert.equal(error.statusCode, status)

    if (message instanceof RegExp) {
        assert.match(error.message, message)
    } else if (message) {
        assert.equal(error.message, message)
    }
}

const jsonResponse = (payload, { ok = true, status = 200 } = {}) => ({
    ok,
    status,
    json: async () => payload
})

const withMockFetch = async (handler, run) => {
    const originalFetch = globalThis.fetch
    const calls = []

    globalThis.fetch = async (url, options) => {
        const call = { url: String(url), options }
        calls.push(call)
        return handler(call)
    }

    try {
        return await run(calls)
    } finally {
        globalThis.fetch = originalFetch
    }
}

test("media type validators accept movie and tv and reject other values", () => {
    assert.equal(parseMediaType("movie"), "movie")
    assert.equal(parseMediaType(" TV "), "tv")
    assert.equal(parseOptionalMediaType("all"), null)
    assert.equal(parseOptionalMediaType(""), null)
    assert.equal(parseOptionalMediaType(undefined), null)
    assert.equal(parseOptionalMediaType("movie"), "movie")

    expectApiError(() => parseMediaType("anime"))
    expectApiError(() => parseMediaType(null))
    expectApiError(() => parseOptionalMediaType("series"), {
        message: "Media type must be movie, tv or all"
    })
})

test("TMDB ids must be positive safe integers", () => {
    assert.equal(parseTmdbId(550), 550)
    assert.equal(parseTmdbId(" 1396 "), 1396)

    ;["", "0", "-5", "12.5", "abc", "1e3", "99999999999999999999", null, undefined]
        .forEach((value) => {
            expectApiError(() => parseTmdbId(value), {
                message: "Invalid TMDB id"
            })
        })
})

test("entry ids must be 24-character hex ObjectIds", () => {
    assert.equal(
        parseEntryId(" 507F1F77BCF86CD799439011 "),
        "507f1f77bcf86cd799439011"
    )

    ;["", "abc", "507f1f77bcf86cd79943901", "zzzzzzzzzzzzzzzzzzzzzzzz", null]
        .forEach((value) => {
            expectApiError(() => parseEntryId(value), {
                message: "Invalid diary entry id"
            })
        })
})

test("timezone offsets accept whole minutes within UTC-14 and UTC+14", () => {
    assert.equal(parseTimezoneOffset(undefined), 0)
    assert.equal(parseTimezoneOffset(""), 0)
    assert.equal(parseTimezoneOffset(-330), -330)
    assert.equal(parseTimezoneOffset("840"), 840)
    assert.equal(parseTimezoneOffset(-840), -840)

    ;[841, -841, 330.5, "abc", Infinity, NaN, true]
        .forEach((value) => {
            expectApiError(() => parseTimezoneOffset(value), {
                message: "Invalid timezone offset"
            })
        })
})

test("getLocalDateString converts UTC instants using JavaScript offset semantics", () => {
    const now = new Date("2026-06-10T22:30:00.000Z")

    assert.equal(getLocalDateString(now, 0), "2026-06-10")
    // UTC+2 uses getTimezoneOffset() = -120, so local time is the next day.
    assert.equal(getLocalDateString(now, -120), "2026-06-11")
    // UTC-5 uses getTimezoneOffset() = 300, so local time is earlier that day.
    assert.equal(getLocalDateString(now, 300), "2026-06-10")
    assert.equal(
        getLocalDateString(new Date("2026-01-01T00:30:00.000Z"), 60),
        "2025-12-31"
    )
})

test("parseWatchedAt stores date-only values at noon UTC", () => {
    const parsed = parseWatchedAt("2026-05-09", {
        now: new Date("2026-06-01T00:00:00.000Z")
    })

    assert.ok(parsed instanceof Date)
    assert.equal(parsed.toISOString(), "2026-05-09T12:00:00.000Z")
    assert.equal(formatWatchedDate(parsed), "2026-05-09")
    assert.equal(formatWatchedDate("not-a-date"), null)
})

test("parseWatchedAt validates real calendar dates and rejects malformed inputs", () => {
    const options = { now: new Date("2026-12-31T23:59:59.000Z") }

    ;[
        "2026-02-30",
        "2025-02-29",
        "2024-04-31",
        "2026-13-01",
        "2026-00-10",
        "2026-01-00",
        "1899-12-31",
        "2026-2-3",
        "2026/01/01",
        "01-01-2026",
        "today",
        "",
        null,
        undefined,
        20260101,
        {}
    ].forEach((value) => {
        expectApiError(() => parseWatchedAt(value, options), {
            message: /watched date/i
        })
    })

    assert.equal(
        parseWatchedAt("2024-02-29", options).toISOString(),
        "2024-02-29T12:00:00.000Z"
    )
})

test("parseWatchedAt compares date-only values against the user's local today", () => {
    const now = new Date("2026-06-10T22:30:00.000Z")

    // In UTC+2 the user's local today is already 2026-06-11.
    assert.equal(
        parseWatchedAt("2026-06-11", {
            now,
            timezoneOffsetMinutes: -120
        }).toISOString(),
        "2026-06-11T12:00:00.000Z"
    )
    expectApiError(() => parseWatchedAt("2026-06-12", {
        now,
        timezoneOffsetMinutes: -120
    }), {
        message: "Watched date cannot be in the future"
    })

    // In UTC-5 the user's local today is still 2026-06-10.
    expectApiError(() => parseWatchedAt("2026-06-11", {
        now,
        timezoneOffsetMinutes: 300
    }), {
        message: "Watched date cannot be in the future"
    })
    assert.equal(
        parseWatchedAt("2026-06-10", {
            now,
            timezoneOffsetMinutes: 300
        }).toISOString(),
        "2026-06-10T12:00:00.000Z"
    )
})

test("parseWatchedAt accepts valid past ISO timestamps and rejects future or invalid ones", () => {
    const now = new Date("2026-06-01T12:00:00.000Z")

    assert.equal(
        parseWatchedAt("2026-05-01T08:30:00.000Z", { now }).toISOString(),
        "2026-05-01T08:30:00.000Z"
    )
    assert.equal(
        parseWatchedAt("2026-05-01T08:30+05:30", { now }).toISOString(),
        "2026-05-01T03:00:00.000Z"
    )
    assert.equal(
        parseWatchedAt(new Date("2026-04-01T10:00:00.000Z"), { now })
            .toISOString(),
        "2026-04-01T10:00:00.000Z"
    )

    expectApiError(() => parseWatchedAt("2026-06-01T12:00:01.000Z", { now }), {
        message: "Watched date cannot be in the future"
    })

    ;[
        "2026-02-30T10:00:00.000Z",
        "2026-04-31T10:00:00.000Z",
        "2026-05-01T25:00:00.000Z",
        "2026-05-01T10:60:00.000Z",
        "2026-05-01T10:30:00",
        "2026-05-01 10:30:00Z",
        "2026-05-01T10:30:00+25:00"
    ].forEach((value) => {
        expectApiError(() => parseWatchedAt(value, { now }), {
            message: /watched date/i
        })
    })
})

test("diary filters validate media type, sort and pagination bounds", () => {
    assert.deepEqual(parseDiaryFilters(), {
        mediaType: null,
        sort: "newest",
        page: 1,
        limit: DEFAULT_PAGE_LIMIT,
        skip: 0
    })
    assert.deepEqual(parseDiaryFilters({
        mediaType: "TV",
        sort: " OLDEST ",
        page: "3",
        limit: "10"
    }), {
        mediaType: "tv",
        sort: "oldest",
        page: 3,
        limit: 10,
        skip: 20
    })
    assert.equal(parseDiaryFilters({ type: "all" }).mediaType, null)
    assert.equal(parseDiaryFilters({ limit: String(MAX_PAGE_LIMIT) }).limit, 50)

    expectApiError(() => parseDiaryFilters({ sort: "popular" }), {
        message: "Sort must be newest or oldest"
    })
    expectApiError(() => parseDiaryFilters({ page: "0" }))
    expectApiError(() => parseDiaryFilters({ page: "abc" }))
    expectApiError(() => parseDiaryFilters({ limit: "51" }))
    expectApiError(() => parseDiaryFilters({ limit: "1.5" }))
    expectApiError(() => parseDiaryFilters({ type: "anime" }))
})

test("diary years validate supported range and all-time scope", () => {
    const currentYear = new Date().getUTCFullYear()

    assert.equal(parseDiaryYear(undefined), currentYear)
    assert.equal(parseDiaryYear(""), currentYear)
    assert.equal(parseDiaryYear("2024"), 2024)
    assert.equal(parseDiaryYear("1900"), 1900)
    assert.equal(parseDiaryYear("2100"), 2100)
    assert.equal(parseDiaryYear("all", { allowAll: true }), null)

    expectApiError(() => parseDiaryYear("all"))
    expectApiError(() => parseDiaryYear("1899"))
    expectApiError(() => parseDiaryYear("2101"))
    expectApiError(() => parseDiaryYear("20x5"))
})

test("year bounds, month metadata and title keys are deterministic", () => {
    const { start, end } = getUtcYearBounds(2025)

    assert.equal(start.toISOString(), "2025-01-01T00:00:00.000Z")
    assert.equal(end.toISOString(), "2026-01-01T00:00:00.000Z")
    assert.equal(MONTHS.length, 12)
    assert.deepEqual(MONTHS[0], { month: 1, label: "January", shortLabel: "Jan" })
    assert.deepEqual(MONTHS[11], { month: 12, label: "December", shortLabel: "Dec" })
    assert.equal(getMonthKey(2025, 3), "2025-03")
    assert.equal(getMonthLabel(3), "March")
    assert.equal(getMonthLabel(99), "Month 99")
    assert.equal(getTitleKey("movie", 550), "movie:550")
    assert.equal(getTitleKey("tv", 550), "tv:550")
})

test("buildTmdbImageUrl accepts only safe TMDB image paths", () => {
    assert.equal(
        buildTmdbImageUrl("/poster.jpg", "w500"),
        "https://images.test/t/p/w500/poster.jpg"
    )
    assert.equal(
        buildTmdbImageUrl("/avatar.png", "w185"),
        "https://images.test/t/p/w185/avatar.png"
    )

    ;[null, undefined, "", "poster.jpg", "//evil.example/x.jpg", "https://evil.example/x.jpg",
        "/" + "a".repeat(260)].forEach((value) => {
        assert.equal(buildTmdbImageUrl(value), null)
    })
})

test("getDiaryMediaMetadata maps a movie into a compact sanitized snapshot", async () => {
    const cast = [
        { id: 2, name: "Second Actor", profile_path: "/second.jpg", order: 2 },
        { id: 1, name: "First Actor", profile_path: "//evil.example/x.jpg", order: 0 },
        { id: 1, name: "Duplicate Actor", profile_path: "/duplicate.jpg", order: 1 }
    ]

    for (let index = 3; index <= 13; index += 1) {
        cast.push({
            id: index,
            name: ` Actor ${index} `,
            profile_path: `/actor-${index}.jpg`,
            order: index
        })
    }

    cast.push({ id: 99, name: "", order: 0 }, { id: "bad", name: "Bad Id", order: 1 })

    await withMockFetch(() => jsonResponse({
        id: 900001,
        title: "  Test Movie  ",
        poster_path: "/poster.jpg",
        release_date: "2024-03-15",
        genres: [
            { id: 28, name: " Action " },
            { id: 28, name: "Duplicate Action" },
            { id: 12, name: "Adventure" },
            { id: "bad", name: "Broken" },
            { id: 16, name: "" },
            { id: 35, name: 123 }
        ],
        credits: { cast }
    }), async (calls) => {
        const snapshot = await getDiaryMediaMetadata(900001, "movie")

        assert.equal(calls.length, 1)
        assert.equal(
            calls[0].url,
            "https://tmdb.test/3/movie/900001?append_to_response=credits&language=en-US"
        )
        assert.equal(calls[0].options.headers.Authorization, "Bearer test-tmdb-token")

        assert.equal(snapshot.tmdbId, 900001)
        assert.equal(snapshot.mediaType, "movie")
        assert.equal(snapshot.title, "Test Movie")
        assert.equal(snapshot.posterPath, "/poster.jpg")
        assert.equal(snapshot.releaseDate, "2024-03-15")
        assert.deepEqual(snapshot.genres, [
            { id: 28, name: "Action" },
            { id: 12, name: "Adventure" }
        ])
        assert.equal(snapshot.cast.length, 10)
        assert.deepEqual(
            snapshot.cast.map((member) => member.id),
            [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
        )
        assert.equal(snapshot.cast[0].name, "First Actor")
        assert.equal(snapshot.cast[0].profilePath, null)
        assert.equal(snapshot.cast[1].profilePath, "/second.jpg")
        assert.equal(snapshot.cast[2].name, "Actor 3")
        assert.equal(snapshot.cast[2].order, 3)
    })
})

test("getDiaryMediaMetadata maps TV shows and tolerates missing metadata", async () => {
    await withMockFetch((call) => {
        if (call.url.includes("/tv/900002")) {
            return jsonResponse({
                id: 900002,
                name: "Test Show",
                first_air_date: "2020-01-31",
                poster_path: "/show.jpg",
                genres: [
                    { id: 18, name: "Drama" },
                    { id: 18, name: "Drama Again" }
                ],
                aggregate_credits: {
                    cast: [
                        { id: 7, name: "Show Actor", profile_path: "/show-actor.jpg", order: 1 }
                    ]
                }
            })
        }

        return jsonResponse({
            id: 900003,
            name: "   ",
            first_air_date: "2020/01/31",
            poster_path: "unsafe.jpg",
            credits: {
                cast: [
                    { id: 8, name: "Fallback Actor", profile_path: "/fallback.jpg", order: 0 }
                ]
            }
        })
    }, async (calls) => {
        const show = await getDiaryMediaMetadata(900002, "tv")

        assert.equal(
            calls[0].url,
            "https://tmdb.test/3/tv/900002?append_to_response=aggregate_credits&language=en-US"
        )
        assert.equal(show.tmdbId, 900002)
        assert.equal(show.mediaType, "tv")
        assert.equal(show.title, "Test Show")
        assert.equal(show.posterPath, "/show.jpg")
        assert.equal(show.releaseDate, "2020-01-31")
        assert.deepEqual(show.genres, [{ id: 18, name: "Drama" }])
        assert.deepEqual(show.cast, [{
            id: 7,
            name: "Show Actor",
            profilePath: "/show-actor.jpg",
            order: 1
        }])

        const sparse = await getDiaryMediaMetadata(900003, "tv")

        assert.equal(sparse.title, "Untitled")
        assert.equal(sparse.posterPath, null)
        assert.equal(sparse.releaseDate, null)
        assert.deepEqual(sparse.genres, [])
        assert.deepEqual(sparse.cast, [{
            id: 8,
            name: "Fallback Actor",
            profilePath: "/fallback.jpg",
            order: 0
        }])
    })
})

test("getDiaryMediaMetadata translates TMDB 404 responses into clear errors", async () => {
    await withMockFetch(() => jsonResponse(
        { status_message: "Not found" },
        { ok: false, status: 404 }
    ), async () => {
        await expectRejection(getDiaryMediaMetadata(900004, "movie"), {
            status: 404,
            message: "Movie not found"
        })
        await expectRejection(getDiaryMediaMetadata(900005, "tv"), {
            status: 404,
            message: "TV show not found"
        })
    })
})

test("assembleOverallStats handles populated and empty aggregations", () => {
    const recentEntries = [{ id: "entry-1" }]
    const stats = assembleOverallStats({
        summary: [{
            totalEntries: 6,
            movieEntries: 4,
            tvEntries: 2,
            titles: ["movie:1", "movie:2", "movie:3", "tv:5"],
            movieIds: [1, 2, 3, null],
            tvIds: [5, null],
            viewingDays: ["2026-01-01", "2026-01-02", "2026-02-03"],
            firstWatchedAt: new Date("2026-01-01T12:00:00.000Z"),
            lastWatchedAt: new Date("2026-02-03T12:00:00.000Z")
        }]
    }, recentEntries)

    assert.deepEqual(stats, {
        totalEntries: 6,
        movieEntries: 4,
        tvEntries: 2,
        uniqueMovies: 3,
        uniqueTvShows: 1,
        uniqueTitles: 4,
        totalRewatches: 2,
        viewingDays: 3,
        firstWatchedAt: "2026-01-01T12:00:00.000Z",
        lastWatchedAt: "2026-02-03T12:00:00.000Z",
        recentEntries
    })

    assert.deepEqual(assembleOverallStats(null), {
        totalEntries: 0,
        movieEntries: 0,
        tvEntries: 0,
        uniqueMovies: 0,
        uniqueTvShows: 0,
        uniqueTitles: 0,
        totalRewatches: 0,
        viewingDays: 0,
        firstWatchedAt: null,
        lastWatchedAt: null,
        recentEntries: []
    })
})

test("assembleMonthlyStats fills twelve months and picks the earliest active tie", () => {
    const stats = assembleMonthlyStats(2025, [
        { _id: 7, entries: 5, movies: 3, tvShows: 2 },
        { _id: 3, entries: 5, movies: 5, tvShows: 0 },
        { _id: 12, entries: 1, movies: 0, tvShows: 1 }
    ], [2024, 2025])

    assert.equal(stats.year, 2025)
    assert.equal(stats.months.length, 12)
    assert.deepEqual(stats.months[2], {
        month: 3,
        label: "March",
        shortLabel: "Mar",
        entries: 5,
        movies: 5,
        tvShows: 0
    })
    assert.deepEqual(stats.months[0], {
        month: 1,
        label: "January",
        shortLabel: "Jan",
        entries: 0,
        movies: 0,
        tvShows: 0
    })
    assert.equal(stats.totalEntries, 11)
    assert.equal(stats.totalMovies, 8)
    assert.equal(stats.totalTvShows, 3)
    assert.deepEqual(stats.mostActiveMonth, {
        month: 3,
        label: "March",
        shortLabel: "Mar",
        entries: 5
    })
    assert.deepEqual(stats.availableYears, [2024, 2025])

    const empty = assembleMonthlyStats(2026, [], [2026])

    assert.equal(empty.totalEntries, 0)
    assert.equal(empty.mostActiveMonth, null)
    assert.ok(empty.months.every((month) => month.entries === 0))
})

test("assembleYearlyStats computes unique-title percentages and actor totals", () => {
    const stats = assembleYearlyStats(2025, {
        summary: [{
            totalEntries: 6,
            movieEntries: 4,
            tvEntries: 2,
            titles: ["movie:1", "movie:2", "tv:5"],
            movieIds: [1, 2, null],
            tvIds: [5, null],
            viewingDays: ["2025-02-01", "2025-02-02", "2025-08-03"],
            firstWatchedAt: new Date("2025-02-01T12:00:00.000Z"),
            lastWatchedAt: new Date("2025-08-03T12:00:00.000Z")
        }],
        genres: [
            { _id: 28, name: "Action", titleCount: 2 },
            { _id: 12, name: "Adventure", titleCount: 1 },
            { _id: 99, name: "Unused", titleCount: 0 },
            { _id: "bad", name: "Bad", titleCount: 1 }
        ],
        actors: [
            {
                _id: 10,
                name: "Lead Actor",
                profilePath: "/lead.jpg",
                titleCount: 2,
                entryCount: 4,
                order: 0
            },
            {
                _id: 11,
                name: "Supporting Actor",
                profilePath: null,
                titleCount: 1,
                entryCount: 1,
                order: 3
            },
            { _id: 12, name: "Unused", titleCount: 0, entryCount: 0, order: 1 },
            { _id: -1, name: "Bad", titleCount: 1, entryCount: 1, order: 1 }
        ],
        activeMonths: [
            { _id: 8, entries: 2 },
            { _id: 2, entries: 2 },
            { _id: 13, entries: 9 }
        ]
    }, [2024, 2025])

    assert.equal(stats.scope, "2025")
    assert.equal(stats.year, 2025)
    assert.equal(stats.isAllTime, false)
    assert.equal(stats.totalEntries, 6)
    assert.equal(stats.movieEntries, 4)
    assert.equal(stats.tvEntries, 2)
    assert.equal(stats.uniqueMovies, 2)
    assert.equal(stats.uniqueTvShows, 1)
    assert.equal(stats.uniqueTitles, 3)
    assert.equal(stats.totalRewatches, 3)
    assert.equal(stats.viewingDays, 3)
    assert.equal(stats.firstWatchedAt, "2025-02-01T12:00:00.000Z")
    assert.equal(stats.lastWatchedAt, "2025-08-03T12:00:00.000Z")
    assert.deepEqual(stats.mostActiveMonth, {
        month: 2,
        label: "February",
        shortLabel: "Feb",
        entries: 2
    })
    assert.deepEqual(stats.genres, [
        { id: 28, name: "Action", titleCount: 2, percentage: 66.7 },
        { id: 12, name: "Adventure", titleCount: 1, percentage: 33.3 }
    ])
    assert.deepEqual(stats.actors, [
        {
            id: 10,
            name: "Lead Actor",
            profilePath: "/lead.jpg",
            profileUrl: "https://images.test/t/p/w185/lead.jpg",
            titleCount: 2,
            entryCount: 4,
            order: 0
        },
        {
            id: 11,
            name: "Supporting Actor",
            profilePath: null,
            profileUrl: null,
            titleCount: 1,
            entryCount: 1,
            order: 3
        }
    ])
    assert.deepEqual(stats.availableYears, [2024, 2025])

    const allTimeEmpty = assembleYearlyStats(null, {}, [])

    assert.equal(allTimeEmpty.scope, "all")
    assert.equal(allTimeEmpty.year, null)
    assert.equal(allTimeEmpty.isAllTime, true)
    assert.equal(allTimeEmpty.totalEntries, 0)
    assert.equal(allTimeEmpty.totalRewatches, 0)
    assert.equal(allTimeEmpty.mostActiveMonth, null)
    assert.deepEqual(allTimeEmpty.genres, [])
    assert.deepEqual(allTimeEmpty.actors, [])
})
