export const TMDB_PAGE_SIZE = 20

export const MOVIE_LISTS = {
    popular: {
        category: "popular",
        path: "/movies/popular",
        tabLabel: "Popular",
        title: "Popular Movies",
        eyebrow: "Audience favourites",
        description: "The movies drawing the most attention on TMDB right now.",
        ranked: false,
        defaultSort: "popularity"
    },
    "now-playing": {
        category: "now_playing",
        path: "/movies/now-playing",
        tabLabel: "Now Playing",
        title: "Now Playing",
        eyebrow: "In theatres",
        description: "Recent and current theatrical releases, powered by TMDB.",
        ranked: false,
        defaultSort: "popularity"
    },
    upcoming: {
        category: "upcoming",
        path: "/movies/upcoming",
        tabLabel: "Upcoming",
        title: "Upcoming Movies",
        eyebrow: "Coming soon",
        description: "A look at the movies heading to theatres in the weeks ahead.",
        ranked: false,
        defaultSort: "popularity"
    },
    "top-rated": {
        category: "top_rated",
        path: "/movies/top-rated",
        tabLabel: "Top Rated",
        title: "Top Rated Movies",
        eyebrow: "TMDB Top Rated",
        description: "A ranked list of films with the highest TMDB user scores.",
        ranked: true,
        defaultSort: "rating"
    },
    trending: {
        category: "trending",
        path: "/movies/trending",
        tabLabel: "Trending",
        title: "Trending This Week",
        eyebrow: "This week",
        description: "The movies people are talking about on TMDB this week.",
        ranked: false,
        defaultSort: "popularity"
    }
}

export const DEFAULT_LIST_KEY = "popular"

export const MOVIE_LIST_TABS = Object.entries(MOVIE_LISTS).map(([key, list]) => ({
    key,
    ...list
}))

export const FEATURED_GENRE_NAMES = [
    "Action",
    "Adventure",
    "Comedy",
    "Drama",
    "Thriller",
    "Science Fiction",
    "Horror",
    "Romance",
    "Animation",
    "Crime",
    "Mystery",
    "Documentary"
]

export const SORT_OPTIONS = [
    { value: "", label: "Default" },
    { value: "popularity", label: "Popularity" },
    { value: "rating", label: "TMDB rating" },
    { value: "release_date", label: "Release date" }
]

export const MIN_RATING_OPTIONS = [5, 6, 7, 8, 9]

export const FILTER_KEYS = ["genre", "year", "minRating", "language", "sortBy"]

export const EMPTY_FILTERS = {
    genre: "",
    year: "",
    minRating: "",
    language: "",
    sortBy: ""
}
