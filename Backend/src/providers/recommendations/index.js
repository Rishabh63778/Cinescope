import ApiError from "../../utils/apierror.js"
import { TMDBRecommendationProvider } from "./tmdbRecommendationProvider.js"

const PROVIDER_FACTORIES = {
    tmdb: () => new TMDBRecommendationProvider()
}

export const getRecommendationProvider = (
    name = process.env.RECOMMENDATION_PROVIDER || "tmdb"
) => {
    const key = String(name || "tmdb").trim().toLowerCase()
    const factory = PROVIDER_FACTORIES[key]

    if (!factory) {
        throw new ApiError(
            500,
            `Unsupported recommendation provider: ${key}`
        )
    }

    return factory()
}

export {
    TMDBRecommendationProvider
}
