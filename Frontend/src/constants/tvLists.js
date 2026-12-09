export const TV_LISTS = {
    trending: {
        category: "trending",
        path: "/tv/browse/trending",
        tabLabel: "Trending",
        title: "Trending TV Shows",
        eyebrow: "This week",
        description: "The series people are talking about on TMDB this week.",
        ranked: false
    },
    popular: {
        category: "popular",
        path: "/tv/browse/popular",
        tabLabel: "Popular",
        title: "Popular TV Shows",
        eyebrow: "Audience favourites",
        description: "The series drawing the most attention on TMDB right now.",
        ranked: false
    },
    "top-rated": {
        category: "top_rated",
        path: "/tv/browse/top-rated",
        tabLabel: "Top Rated",
        title: "Top Rated TV Shows",
        eyebrow: "TMDB Top Rated",
        description: "A ranked list of series with the highest TMDB user scores.",
        ranked: true
    },
    "airing-today": {
        category: "airing_today",
        path: "/tv/browse/airing-today",
        tabLabel: "Airing Today",
        title: "Airing Today",
        eyebrow: "On screens now",
        description: "Series with an episode scheduled to air today.",
        ranked: false
    },
    "on-the-air": {
        category: "on_the_air",
        path: "/tv/browse/on-the-air",
        tabLabel: "On the Air",
        title: "On the Air",
        eyebrow: "Currently broadcasting",
        description: "Shows with recent or upcoming broadcast episodes.",
        ranked: false
    },
    airing: {
        category: "airing",
        path: "/tv/browse/airing",
        tabLabel: "Currently Airing",
        title: "Currently Airing",
        eyebrow: "Returning series",
        description: "Shows that have started airing and are still in production.",
        ranked: false
    },
    upcoming: {
        category: "upcoming",
        path: "/tv/browse/upcoming",
        tabLabel: "Upcoming",
        title: "Upcoming TV Shows",
        eyebrow: "Coming soon",
        description: "Series with a first air date still to come.",
        ranked: false
    }
}

export const DEFAULT_TV_LIST_KEY = "trending"

export const FEATURED_TV_GENRE_NAMES = [
    "Action & Adventure",
    "Drama",
    "Comedy",
    "Sci-Fi & Fantasy",
    "Crime",
    "Mystery",
    "Animation",
    "Documentary"
]

export const TV_LIST_TABS = Object.entries(TV_LISTS).map(([key, list]) => ({
    key,
    ...list
}))

export const TV_HOME_SECTIONS = [    {
        key: "trending",
        title: "Trending TV Shows",
        subtitle: "The series everyone is watching and talking about right now.",
        eyebrow: "Trending now",
        params: { category: "trending" },
        viewAll: "/tv/browse/trending"
    },
    {
        key: "popular",
        title: "Popular TV Shows",
        subtitle: "The series drawing the most attention on TMDB.",
        eyebrow: "Audience pulse",
        params: { category: "popular" },
        viewAll: "/tv/browse/popular"
    },
    {
        key: "top_rated",
        title: "Top Rated TV Shows",
        subtitle: "Ranked by TMDB user ratings across every season.",
        eyebrow: "Acclaimed",
        params: { category: "top_rated" },
        viewAll: "/tv/browse/top-rated"
    },
    {
        key: "airing_today",
        title: "Airing Today",
        subtitle: "Episodes scheduled to reach screens today.",
        eyebrow: "On screens",
        params: { category: "airing_today" },
        viewAll: "/tv/browse/airing-today"
    },
    {
        key: "on_the_air",
        title: "On the Air",
        subtitle: "Shows with recent or upcoming broadcast episodes.",
        eyebrow: "Broadcasting",
        params: { category: "on_the_air" },
        viewAll: "/tv/browse/on-the-air"
    }
]
