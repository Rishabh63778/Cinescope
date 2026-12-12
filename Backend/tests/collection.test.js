import test from "node:test"
import assert from "node:assert/strict"
import {
    getCollectionDetails,
    getMovieDetails
} from "../src/services/tmdb.service.js"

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

test("normalizes collection details and orders parts by release date", async () => {
    const collectionId = 930001
    const requestedUrls = []

    const result = await withMockedFetch(
        async (url) => {
            requestedUrls.push(String(url))

            return jsonResponse({
                id: collectionId,
                name: "Test Collection",
                overview: "A test saga.",
                poster_path: "/collection-poster.jpg",
                backdrop_path: "/collection-backdrop.jpg",
                parts: [
                    {
                        id: 2,
                        title: "Test Sequel",
                        release_date: "2019-04-26",
                        poster_path: "/sequel.jpg",
                        vote_average: 7.25,
                        vote_count: 120
                    },
                    {
                        id: 1,
                        title: "Test Original",
                        release_date: "2012-05-04",
                        poster_path: "/original.jpg",
                        vote_average: 8.04,
                        vote_count: 240
                    },
                    {
                        id: 3,
                        title: "Undated Entry"
                    }
                ]
            })
        },
        () => getCollectionDetails(collectionId)
    )

    assert.equal(requestedUrls.length, 1)
    assert.match(requestedUrls[0], new RegExp(`/collection/${collectionId}`))
    assert.equal(result.id, collectionId)
    assert.equal(result.name, "Test Collection")
    assert.equal(result.overview, "A test saga.")
    assert.match(result.posterUrl, /\/w500\/collection-poster\.jpg$/)
    assert.match(result.backdropUrl, /\/w1280\/collection-backdrop\.jpg$/)
    assert.equal(result.movieCount, 3)
    assert.deepEqual(result.parts.map((part) => part.id), [1, 2, 3])
    assert.equal(result.firstReleaseDate, "2012-05-04")
    assert.equal(result.lastReleaseDate, "2019-04-26")
    assert.equal(
        result.tmdbUrl,
        `https://www.themoviedb.org/collection/${collectionId}`
    )
})

test("maps a missing TMDB collection to a 404 API error", async () => {
    const collectionId = 930002

    await assert.rejects(
        () => withMockedFetch(
            async () => jsonResponse({ status_message: "Not found" }, 404),
            () => getCollectionDetails(collectionId)
        ),
        (error) => {
            assert.equal(error.statusCode, 404)
            assert.equal(error.message, "Collection not found")
            return true
        }
    )
})

test("attaches the full collection returned by the movie details endpoint", async () => {
    const movieId = 930003
    const collectionId = 930004

    const result = await withMockedFetch(
        async (url) => {
            const value = String(url)

            if (value.includes(`/movie/${movieId}`)) {
                return jsonResponse({
                    id: movieId,
                    title: "Collection Movie",
                    belongs_to_collection: {
                        id: collectionId,
                        name: "Collection From Movie"
                    }
                })
            }

            if (value.includes(`/collection/${collectionId}`)) {
                return jsonResponse({
                    id: collectionId,
                    name: "Collection From Movie",
                    overview: "Fetched separately.",
                    parts: [
                        {
                            id: movieId,
                            title: "Collection Movie",
                            release_date: "2020-01-01"
                        }
                    ]
                })
            }

            if (value.includes("/genre/movie/list")) {
                return jsonResponse({ genres: [] })
            }

            throw new Error(`Unexpected TMDB request: ${value}`)
        },
        () => getMovieDetails(movieId)
    )

    assert.equal(result.title, "Collection Movie")
    assert.equal(result.collection.id, collectionId)
    assert.equal(result.collection.name, "Collection From Movie")
    assert.equal(result.collection.overview, "Fetched separately.")
    assert.equal(result.collection.movieCount, 1)
    assert.deepEqual(result.collection.parts.map((part) => part.id), [movieId])
})

test("does not repeat TMDB collection requests for cached movie details", async () => {
    const movieId = 930007
    const collectionId = 930008
    let collectionRequests = 0

    const result = await withMockedFetch(
        async (url) => {
            const value = String(url)

            if (value.includes(`/movie/${movieId}`)) {
                return jsonResponse({
                    id: movieId,
                    title: "Cached Collection Movie",
                    belongs_to_collection: {
                        id: collectionId,
                        name: "Cached Collection"
                    }
                })
            }

            if (value.includes(`/collection/${collectionId}`)) {
                collectionRequests += 1
                return jsonResponse({
                    id: collectionId,
                    name: "Cached Collection",
                    parts: []
                })
            }

            if (value.includes("/genre/movie/list")) {
                return jsonResponse({ genres: [] })
            }

            throw new Error(`Unexpected TMDB request: ${value}`)
        },
        async () => {
            const first = await getMovieDetails(movieId)
            const second = await getMovieDetails(movieId)
            return { first, second }
        }
    )

    assert.equal(collectionRequests, 1)
    assert.equal(result.first.collection.id, collectionId)
    assert.equal(result.second.collection.id, collectionId)
})

test("keeps movie details usable when the collection lookup fails", async () => {
    const movieId = 930005
    const collectionId = 930006
    let collectionRequested = false

    const result = await withMockedFetch(
        async (url) => {
            const value = String(url)

            if (value.includes(`/movie/${movieId}`)) {
                return jsonResponse({
                    id: movieId,
                    title: "Standalone-safe Movie",
                    belongs_to_collection: {
                        id: collectionId,
                        name: "Broken Collection"
                    }
                })
            }

            if (value.includes(`/collection/${collectionId}`)) {
                collectionRequested = true
                return jsonResponse({ status_message: "TMDB unavailable" }, 500)
            }

            if (value.includes("/genre/movie/list")) {
                return jsonResponse({ genres: [] })
            }

            throw new Error(`Unexpected TMDB request: ${value}`)
        },
        () => getMovieDetails(movieId)
    )

    assert.equal(collectionRequested, true)
    assert.equal(result.title, "Standalone-safe Movie")
    assert.equal(result.collection, null)
    assert.equal(result.description, "No description available.")
})
