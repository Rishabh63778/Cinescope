import test from "node:test"
import assert from "node:assert/strict"
import { getWatchProviders } from "../src/services/tmdb.service.js"
import { getmovieproviders } from "../src/controllers/movie.controller.js"
import { gettvproviders } from "../src/controllers/tv.controller.js"
import {
    WATCH_PROVIDER_COUNTRIES,
    getWatchProviderCountry,
    parseWatchProviderCountry
} from "../src/utils/watchProviders.js"

process.env.TMDB_ACCESS_TOKEN = "test-access-token"

const originalFetch = globalThis.fetch

const jsonResponse = (payload, status = 200) => new Response(
    JSON.stringify(payload),
    {
        status,
        headers: { "content-type": "application/json" }
    }
)

const withMockedFetch = async (mockFetch, run) => {
    globalThis.fetch = mockFetch

    try {
        return await run()
    }
    finally {
        globalThis.fetch = originalFetch
    }
}

const provider = (id, name, priority = 0, logoPath = null) => ({
    provider_id: id,
    provider_name: name,
    display_priority: priority,
    logo_path: logoPath
})

const callController = async (handler, req) => {
    let received = null
    let capturedError = null

    await new Promise((resolve) => {
        handler(
            req,
            {
                status(code) {
                    received = { statusCode: code }
                    return this
                },
                json(payload) {
                    received.payload = payload
                    resolve()
                    return this
                }
            },
            (error) => {
                capturedError = error
                resolve()
            }
        )
    })

    return { received, capturedError }
}

test("supports the required watch-provider countries and validates country codes", () => {
    assert.deepEqual(
        WATCH_PROVIDER_COUNTRIES.map((country) => country.code),
        ["IN", "US", "GB", "CA", "AU", "DE", "FR"]
    )
    assert.ok(WATCH_PROVIDER_COUNTRIES.every((country) => country.name && country.flag))

    assert.equal(parseWatchProviderCountry(undefined), "IN")
    assert.equal(parseWatchProviderCountry(""), "IN")
    assert.equal(parseWatchProviderCountry(" us "), "US")
    assert.equal(parseWatchProviderCountry("gb"), "GB")

    ;["XX", "USA", "12", "I", null].forEach((value) => {
        if (value === null) return

        assert.throws(
            () => parseWatchProviderCountry(value),
            (error) => {
                assert.equal(error.statusCode, 400)
                assert.match(error.message, /Unsupported country/)
                return true
            }
        )
    })

    assert.deepEqual(getWatchProviderCountry("in"), {
        code: "IN",
        name: "India",
        flag: "🇮🇳"
    })
})

test("normalizes movie watch providers into stream, rent and buy categories", async () => {
    const movieId = 700001
    const requestedUrls = []

    const result = await withMockedFetch(
        async (url) => {
            requestedUrls.push(String(url))

            return jsonResponse({
                id: movieId,
                results: {
                    IN: {
                        link: `https://www.themoviedb.org/movie/${movieId}/watch?locale=IN`,
                        flatrate: [
                            provider(8, "Netflix", 0, "/netflix.jpg"),
                            provider(119, "Amazon Prime Video", 2, "/prime.jpg"),
                            provider(8, "Netflix duplicate", 5, "/duplicate.jpg"),
                            { provider_id: "invalid", provider_name: "Ignored" },
                            { provider_id: 99, provider_name: "   " }
                        ],
                        rent: [
                            provider(2, "Apple TV", 0, "/apple.jpg")
                        ],
                        buy: [
                            provider(3, "Google Play Movies", 1, "/google.jpg")
                        ],
                        free: [
                            provider(10, "Free Service", 0, "/free.jpg")
                        ]
                    },
                    US: {
                        link: `https://www.themoviedb.org/movie/${movieId}/watch?locale=US`,
                        flatrate: [provider(9, "US Only", 0)]
                    }
                }
            })
        },
        () => getWatchProviders("movie", movieId, "IN")
    )

    assert.equal(requestedUrls.length, 1)
    assert.match(requestedUrls[0], new RegExp(`/movie/${movieId}/watch/providers`))
    assert.doesNotMatch(requestedUrls[0], /watch_region/)

    assert.equal(result.mediaType, "movie")
    assert.equal(result.mediaId, movieId)
    assert.deepEqual(result.country, {
        code: "IN",
        name: "India",
        flag: "🇮🇳"
    })
    assert.equal(
        result.link,
        `https://www.themoviedb.org/movie/${movieId}/watch?locale=IN`
    )
    assert.equal(result.available, true)
    assert.deepEqual(Object.keys(result.categories), ["stream", "rent", "buy"])
    assert.deepEqual(
        result.categories.stream.map((item) => item.name),
        ["Netflix", "Amazon Prime Video"]
    )
    assert.equal(
        result.categories.stream[0].logoUrl,
        "https://image.tmdb.org/t/p/w92/netflix.jpg"
    )
    assert.equal(result.categories.stream[0].logo.url, result.categories.stream[0].logoUrl)
    assert.deepEqual(
        result.categories.rent.map((item) => item.name),
        ["Apple TV"]
    )
    assert.deepEqual(
        result.categories.buy.map((item) => item.name),
        ["Google Play Movies"]
    )
    assert.equal(
        result.attribution,
        "Streaming availability powered by JustWatch."
    )
})

test("fetches TV providers once and serves multiple countries from the cached response", async () => {
    const tvId = 700002
    let fetchCalls = 0
    const requestedUrls = []

    const result = await withMockedFetch(
        async (url) => {
            fetchCalls += 1
            requestedUrls.push(String(url))

            return jsonResponse({
                id: tvId,
                results: {
                    US: {
                        link: `https://www.themoviedb.org/tv/${tvId}/watch?locale=US`,
                        flatrate: [
                            provider(1899, "HBO Max", 0, "/hbo.jpg")
                        ]
                    }
                }
            })
        },
        async () => {
            const us = await getWatchProviders("tv", tvId, "US")
            const india = await getWatchProviders("tv", tvId, "IN")
            const usAgain = await getWatchProviders("tv", tvId, "US")

            return { us, india, usAgain }
        }
    )

    assert.equal(fetchCalls, 1)
    assert.match(requestedUrls[0], new RegExp(`/tv/${tvId}/watch/providers`))
    assert.equal(result.us.mediaType, "tv")
    assert.equal(result.us.available, true)
    assert.deepEqual(
        result.us.categories.stream.map((item) => item.name),
        ["HBO Max"]
    )
    assert.equal(result.us.link, `https://www.themoviedb.org/tv/${tvId}/watch?locale=US`)

    assert.equal(result.india.country.code, "IN")
    assert.equal(result.india.available, false)
    assert.equal(result.india.link, null)
    assert.deepEqual(result.india.categories, {
        stream: [],
        rent: [],
        buy: []
    })

    assert.deepEqual(result.usAgain, result.us)
})

test("handles empty and unsafe provider payloads gracefully", async () => {
    const emptyMovieId = 700003
    const unsafeMovieId = 700004

    const result = await withMockedFetch(
        async (url) => {
            if (String(url).includes(`/movie/${emptyMovieId}/`)) {
                return jsonResponse({ id: emptyMovieId, results: {} })
            }

            return jsonResponse({
                id: unsafeMovieId,
                results: {
                    IN: {
                        link: "https://example.com/not-tmdb",
                        flatrate: [
                            {
                                provider_id: 50,
                                provider_name: "No Logo Provider",
                                logo_path: null
                            }
                        ],
                        rent: "not-an-array",
                        buy: null
                    }
                }
            })
        },
        async () => {
            const empty = await getWatchProviders("movie", emptyMovieId, "IN")
            const unsafe = await getWatchProviders("movie", unsafeMovieId, "IN")
            return { empty, unsafe }
        }
    )

    assert.equal(result.empty.available, false)
    assert.equal(result.empty.link, null)
    assert.deepEqual(result.empty.categories, {
        stream: [],
        rent: [],
        buy: []
    })

    assert.equal(result.unsafe.available, true)
    assert.equal(result.unsafe.link, null)
    assert.deepEqual(result.unsafe.categories, {
        stream: [{
            id: 50,
            name: "No Logo Provider",
            logo: null,
            logoUrl: null
        }],
        rent: [],
        buy: []
    })
})

test("does not cache failed TMDB requests and maps upstream errors", async () => {
    const flakyId = 700005
    let flakyCalls = 0

    const recovered = await withMockedFetch(
        async () => {
            flakyCalls += 1

            if (flakyCalls === 1) {
                return jsonResponse({ status_message: "Upstream unavailable" }, 500)
            }

            return jsonResponse({
                id: flakyId,
                results: {
                    IN: {
                        link: `https://www.themoviedb.org/movie/${flakyId}/watch?locale=IN`,
                        flatrate: [provider(8, "Netflix")]
                    }
                }
            })
        },
        async () => {
            await assert.rejects(
                () => getWatchProviders("movie", flakyId, "IN"),
                (error) => {
                    assert.equal(error.statusCode, 502)
                    return true
                }
            )

            return getWatchProviders("movie", flakyId, "IN")
        }
    )

    assert.equal(flakyCalls, 2)
    assert.equal(recovered.available, true)
    assert.equal(recovered.categories.stream[0].name, "Netflix")

    const missingId = 700006

    await withMockedFetch(
        async () => jsonResponse({ status_message: "Not found" }, 404),
        () => assert.rejects(
            () => getWatchProviders("tv", missingId, "US"),
            (error) => {
                assert.equal(error.statusCode, 404)
                assert.equal(error.message, "TV show watch providers not found")
                return true
            }
        )
    )

    const limitedId = 700007

    await withMockedFetch(
        async () => jsonResponse({ status_message: "Too many requests" }, 429),
        () => assert.rejects(
            () => getWatchProviders("movie", limitedId, "US"),
            (error) => {
                assert.equal(error.statusCode, 503)
                assert.match(error.message, /rate limit/i)
                return true
            }
        )
    )
})

test("movie and TV controllers return consistent watch-provider payloads", async () => {
    const movieId = 700010
    const tvId = 700011

    const result = await withMockedFetch(
        async (url) => {
            const value = String(url)

            if (value.includes(`/movie/${movieId}/watch/providers`)) {
                return jsonResponse({
                    id: movieId,
                    results: {
                        US: {
                            link: `https://www.themoviedb.org/movie/${movieId}/watch?locale=US`,
                            rent: [provider(2, "Apple TV", 0, "/apple.jpg")]
                        }
                    }
                })
            }

            if (value.includes(`/tv/${tvId}/watch/providers`)) {
                return jsonResponse({
                    id: tvId,
                    results: {
                        US: {
                            link: `https://www.themoviedb.org/tv/${tvId}/watch?locale=US`,
                            buy: [provider(3, "Google Play Movies", 0, "/google.jpg")]
                        }
                    }
                })
            }

            throw new Error(`Unexpected TMDB request: ${value}`)
        },
        async () => {
            const movieResult = await callController(getmovieproviders, {
                params: { movieId: String(movieId) },
                query: { country: "us" }
            })
            const tvResult = await callController(gettvproviders, {
                params: { tvId: String(tvId) },
                query: { country: "US" }
            })

            return { movieResult, tvResult }
        }
    )

    assert.equal(result.movieResult.capturedError, null)
    assert.equal(result.movieResult.received.statusCode, 200)
    assert.equal(result.movieResult.received.payload.success, true)
    assert.equal(
        result.movieResult.received.payload.message,
        "Watch providers fetched successfully"
    )
    assert.equal(result.movieResult.received.payload.data.mediaType, "movie")
    assert.equal(result.movieResult.received.payload.data.mediaId, movieId)
    assert.equal(result.movieResult.received.payload.data.country.code, "US")
    assert.equal(result.movieResult.received.payload.data.available, true)
    assert.equal(
        result.movieResult.received.payload.data.categories.rent[0].name,
        "Apple TV"
    )

    assert.equal(result.tvResult.capturedError, null)
    assert.equal(result.tvResult.received.statusCode, 200)
    assert.equal(result.tvResult.received.payload.success, true)
    assert.equal(result.tvResult.received.payload.data.mediaType, "tv")
    assert.equal(result.tvResult.received.payload.data.mediaId, tvId)
    assert.equal(result.tvResult.received.payload.data.available, true)
    assert.equal(
        result.tvResult.received.payload.data.categories.buy[0].name,
        "Google Play Movies"
    )
})

test("controllers reject invalid ids and unsupported countries without calling TMDB", async () => {
    let fetchCalls = 0

    await withMockedFetch(
        async () => {
            fetchCalls += 1
            throw new Error("TMDB should not be called")
        },
        async () => {
            const invalidMovie = await callController(getmovieproviders, {
                params: { movieId: "not-a-number" },
                query: { country: "IN" }
            })
            const invalidTv = await callController(gettvproviders, {
                params: { tvId: "0" },
                query: { country: "IN" }
            })
            const invalidCountry = await callController(getmovieproviders, {
                params: { movieId: "700012" },
                query: { country: "XX" }
            })
            const invalidTvCountry = await callController(gettvproviders, {
                params: { tvId: "700013" },
                query: { country: "ZZ" }
            })

            assert.equal(invalidMovie.capturedError?.statusCode, 400)
            assert.equal(invalidTv.capturedError?.statusCode, 400)
            assert.equal(invalidCountry.capturedError?.statusCode, 400)
            assert.match(invalidCountry.capturedError?.message, /Unsupported country/)
            assert.equal(invalidTvCountry.capturedError?.statusCode, 400)
        }
    )

    assert.equal(fetchCalls, 0)
})
