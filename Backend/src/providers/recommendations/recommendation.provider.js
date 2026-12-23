export const RECOMMENDATION_SECTION_IDS = Object.freeze({
    RECOMMENDED: "recommended",
    BECAUSE_YOU_WATCHED: "because-you-watched",
    FAVOURITES: "favourites",
    GENRES: "genres",
    ACTORS: "actors"
})

// Providers only generate candidates and transparent source signals. Profile
// aggregation, exclusion, ranking, pagination and caching stay centralized in
// RecommendationService so another provider (for example a future Python ML
// service) can plug in without changing the public API.
export class RecommendationProvider {
    constructor({ name = "base" } = {}) {
        this.name = name
    }

    async getRecommended(profile, filters) {
        return this.getSectionCandidates(
            RECOMMENDATION_SECTION_IDS.RECOMMENDED,
            profile,
            filters
        )
    }

    async getBecauseYouWatched(profile, filters) {
        return this.getSectionCandidates(
            RECOMMENDATION_SECTION_IDS.BECAUSE_YOU_WATCHED,
            profile,
            filters
        )
    }

    async getSimilarToFavourites(profile, filters) {
        return this.getSectionCandidates(
            RECOMMENDATION_SECTION_IDS.FAVOURITES,
            profile,
            filters
        )
    }

    async getPreferredGenres(profile, filters) {
        return this.getSectionCandidates(
            RECOMMENDATION_SECTION_IDS.GENRES,
            profile,
            filters
        )
    }

    async getDiscoverActors(profile, filters) {
        return this.getSectionCandidates(
            RECOMMENDATION_SECTION_IDS.ACTORS,
            profile,
            filters
        )
    }

    async getSectionCandidates() {
        throw new Error(
            "RecommendationProvider subclasses must implement getSectionCandidates"
        )
    }
}
