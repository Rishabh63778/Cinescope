import api from "./axios.js"
import { buildRecommendationQuery } from "../utils/recommendations.js"

const requestRecommendations = (endpoint, options = {}) => {
    const { signal, ...query } = options

    return api.get(endpoint, {
        params: buildRecommendationQuery(query),
        ...(signal ? { signal } : {})
    })
}

export const fetchRecommended = (options = {}) => (
    requestRecommendations("/api/recommendations", options)
)

export const fetchBecauseYouWatched = (options = {}) => (
    requestRecommendations("/api/recommendations/because-you-watched", options)
)

export const fetchSimilarToFavourites = (options = {}) => (
    requestRecommendations("/api/recommendations/favourites", options)
)

export const fetchPreferredGenres = (options = {}) => (
    requestRecommendations("/api/recommendations/genres", options)
)

export const fetchDiscoverActors = (options = {}) => (
    requestRecommendations("/api/recommendations/actors", options)
)
