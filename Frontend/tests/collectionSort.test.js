import test from "node:test"
import assert from "node:assert/strict"
import {
    COLLECTION_SORT_OPTIONS,
    sortCollectionMovies
} from "../src/utils/collectionSort.js"

const movies = [
    {
        id: 3,
        title: "Third Film",
        releaseDate: "2019-04-26",
        rating: 6.8
    },
    {
        id: 1,
        title: "First Film",
        releaseDate: "2012-05-04",
        rating: 8.1
    },
    {
        id: 2,
        title: "Undated Film",
        releaseDate: null,
        rating: 0
    }
]

test("keeps TMDB collection order by default", () => {
    assert.deepEqual(
        sortCollectionMovies(movies).map((movie) => movie.id),
        [3, 1, 2]
    )
    assert.deepEqual(
        sortCollectionMovies(movies, "collection").map((movie) => movie.id),
        [3, 1, 2]
    )
})

test("sorts by release date and leaves undated films last", () => {
    assert.deepEqual(
        sortCollectionMovies(movies, "release-asc").map((movie) => movie.id),
        [1, 3, 2]
    )
    assert.deepEqual(
        sortCollectionMovies(movies, "release-desc").map((movie) => movie.id),
        [3, 1, 2]
    )
})

test("sorts by rating and leaves unrated films last", () => {
    assert.deepEqual(
        sortCollectionMovies(movies, "rating-desc").map((movie) => movie.id),
        [1, 3, 2]
    )
})

test("does not mutate the TMDB parts array", () => {
    const originalOrder = movies.map((movie) => movie.id)

    sortCollectionMovies(movies, "rating-desc")
    sortCollectionMovies(movies, "release-asc")

    assert.deepEqual(
        movies.map((movie) => movie.id),
        originalOrder
    )
})

test("offers useful, limited sort options", () => {
    assert.deepEqual(
        COLLECTION_SORT_OPTIONS.map((option) => option.value),
        ["collection", "release-asc", "release-desc", "rating-desc"]
    )
})
