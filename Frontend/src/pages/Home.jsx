import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import api from "../api/axios.js"
import { fetchGenres } from "../api/movieMetadata.js"
import FavouriteButton from "../components/FavouriteButton.jsx"
import Navbar from "../components/Navbar.jsx"
import MovieRow from "../components/MovieRow.jsx"
import TvShowCarousel from "../components/TvShowCarousel.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import {
    ArrowRightIcon,
    FilmIcon,
    HeartIcon,
    SearchIcon,
    SparkleIcon,
    StarIcon,
    TicketIcon,
    TvIcon
} from "../components/Icons.jsx"
import { FEATURED_GENRE_NAMES } from "../constants/movieLists.js"
import "../styles/Home.css"
import "../styles/MovieRow.css"

const HOME_SECTIONS = [
    {
        key: "trending",
        title: "Trending This Week",
        subtitle: "The films everyone is talking about right now.",
        eyebrow: "Trending now",
        params: { category: "trending" },
        viewAll: "/movies/trending"
    },
    {
        key: "top_rated",
        title: "Top Rated Movies",
        subtitle: "Ranked by TMDB user ratings — not IMDb's Top 250.",
        eyebrow: "Acclaimed",
        params: { category: "top_rated" },
        viewAll: "/movies/top-rated"
    },
    {
        key: "popular",
        title: "Popular Movies",
        subtitle: "The films drawing the most attention on TMDB.",
        eyebrow: "Audience pulse",
        params: { category: "popular" },
        viewAll: "/movies/popular"
    },
    {
        key: "now_playing",
        title: "Now Playing",
        subtitle: "Recent and current theatrical releases.",
        eyebrow: "In cinemas",
        params: { category: "now_playing" },
        viewAll: "/movies/now-playing"
    },
    {
        key: "upcoming",
        title: "Upcoming Movies",
        subtitle: "A look at what is coming to theatres next.",
        eyebrow: "On the horizon",
        params: { category: "upcoming" },
        viewAll: "/movies/upcoming"
    }
]

const DEFAULT_GENRE_ID = 28

const QUICK_LINKS = [
    {
        title: "Search the catalogue",
        description: "Films, TV shows and the people behind them.",
        to: "/search",
        icon: SearchIcon
    },
    {
        title: "Browse all movies",
        description: "Popular, now playing and coming soon.",
        to: "/movies",
        icon: FilmIcon
    },
    {
        title: "Browse TV shows",
        description: "Trending, airing today and on the air.",
        to: "/tv",
        icon: TvIcon
    },
    {
        title: "Genre rankings",
        description: "Find the best of every genre.",
        to: "/genres",
        icon: TicketIcon
    }
]

function HomeHeroSkeleton() {
    return (
        <section className="Home-Hero Home-Hero--Skeleton" aria-label="Loading featured film">
            <div className="Home-Hero-Backdrop" aria-hidden="true">
                <div className="Skeleton-Block Home-Hero-Skeleton-Backdrop" />
            </div>

            <div className="Home-Hero-Inner Container">
                <div className="Home-Hero-Copy">
                    <div className="Skeleton-Block Home-Hero-Skeleton-Eyebrow" />
                    <div className="Skeleton-Block Home-Hero-Skeleton-Title" />
                    <div className="Skeleton-Block Home-Hero-Skeleton-Title Home-Hero-Skeleton-Title--Short" />
                    <div className="Skeleton-Block Home-Hero-Skeleton-Meta" />
                    <div className="Skeleton-Block Home-Hero-Skeleton-Line" />
                    <div className="Skeleton-Block Home-Hero-Skeleton-Line" />
                    <div className="Skeleton-Block Home-Hero-Skeleton-Line Home-Hero-Skeleton-Line--Short" />
                    <div className="Home-Hero-Skeleton-Actions">
                        <div className="Skeleton-Block Home-Hero-Skeleton-Button" />
                        <div className="Skeleton-Block Home-Hero-Skeleton-Button" />
                    </div>
                </div>

                <div className="Skeleton-Block Home-Hero-Skeleton-Poster" />
            </div>
        </section>
    )
}

function Home() {
    const [rows, setRows] = useState({})
    const [sectionErrors, setSectionErrors] = useState({})
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [homeReloadToken, setHomeReloadToken] = useState(0)

    const [genres, setGenres] = useState([])
    const [selectedGenreId, setSelectedGenreId] = useState(DEFAULT_GENRE_ID)
    const [genreMovies, setGenreMovies] = useState([])
    const [genreLoading, setGenreLoading] = useState(true)
    const [genreError, setGenreError] = useState("")
    const [genreReloadToken, setGenreReloadToken] = useState(0)

    const [tvRow, setTvRow] = useState([])
    const [tvLoading, setTvLoading] = useState(true)
    const [tvError, setTvError] = useState("")
    const [tvReloadToken, setTvReloadToken] = useState(0)

    useEffect(() => {
        let cancelled = false

        const fetchHome = async () => {
            setLoading(true)
            setError("")
            setSectionErrors({})

            const responses = await Promise.allSettled(
                HOME_SECTIONS.map((section) => (
                    api.get("/movies", { params: section.params })
                ))
            )

            if (cancelled) return

            const nextRows = {}
            const nextErrors = {}
            let successfulRequests = 0

            responses.forEach((response, index) => {
                const section = HOME_SECTIONS[index]

                if (response.status === "fulfilled") {
                    successfulRequests += 1
                    nextRows[section.key] = response.value.data?.data?.results || []
                } else {
                    nextErrors[section.key] = (
                        response.reason?.response?.data?.message
                        || "Unable to load this section right now."
                    )
                }
            })

            setRows(nextRows)
            setSectionErrors(nextErrors)

            if (successfulRequests === 0) {
                setError("Unable to load movies right now. Please try again.")
            }

            setLoading(false)
        }

        fetchHome()

        return () => {
            cancelled = true
        }
    }, [homeReloadToken])

    useEffect(() => {
        let cancelled = false
        const controller = new AbortController()

        const fetchTvRow = async () => {
            setTvLoading(true)
            setTvError("")

            try {
                const response = await api.get("/tv", {
                    params: { category: "trending" },
                    signal: controller.signal
                })

                if (!cancelled) {
                    setTvRow(response.data?.data?.results || [])
                }
            } catch (err) {
                if (cancelled) return

                if (err.code === "ERR_CANCELED" || err.name === "CanceledError") {
                    return
                }

                setTvRow([])
                setTvError(
                    err.response?.data?.message
                    || "Unable to load trending TV shows right now."
                )
            } finally {
                if (!cancelled) {
                    setTvLoading(false)
                }
            }
        }

        fetchTvRow()

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [tvReloadToken])

    useEffect(() => {
        let cancelled = false

        fetchGenres()
            .then((result) => {
                if (!cancelled) {
                    setGenres(result)
                }
            })
            .catch(() => {
                // The genre row can still load its default genre without labels.
            })

        return () => {
            cancelled = true
        }
    }, [])

    useEffect(() => {
        let cancelled = false
        const controller = new AbortController()

        const fetchGenreMovies = async () => {
            setGenreLoading(true)
            setGenreError("")

            try {
                const response = await api.get("/movies", {
                    params: {
                        category: "top_rated",
                        genre: selectedGenreId,
                        sortBy: "rating"
                    },
                    signal: controller.signal
                })

                if (!cancelled) {
                    setGenreMovies(response.data?.data?.results || [])
                }
            } catch (err) {
                if (cancelled) return

                if (err.code === "ERR_CANCELED" || err.name === "CanceledError") {
                    return
                }

                setGenreMovies([])
                setGenreError(
                    err.response?.data?.message
                    || "Unable to load genre rankings right now."
                )
            } finally {
                if (!cancelled) {
                    setGenreLoading(false)
                }
            }
        }

        fetchGenreMovies()

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [selectedGenreId, genreReloadToken])

    const retrySection = async (section) => {
        setSectionErrors((current) => ({
            ...current,
            [section.key]: ""
        }))

        try {
            const response = await api.get("/movies", { params: section.params })

            setRows((current) => ({
                ...current,
                [section.key]: response.data?.data?.results || []
            }))
        } catch (err) {
            setSectionErrors((current) => ({
                ...current,
                [section.key]: (
                    err.response?.data?.message
                    || "Unable to load this section right now."
                )
            }))
        }
    }

    const featured = rows.trending?.find((movie) => movie.backdrop?.url)
        || rows.trending?.[0]
        || null

    const selectedGenre = genres.find(
        (genre) => String(genre.id) === String(selectedGenreId)
    )
    const selectedGenreName = selectedGenre?.name || "Action"

    const featuredRating = Number(featured?.rating)
    const featuredGenres = featured?.genre?.slice(0, 2) || []
    const featuredVotes = Number(featured?.voteCount)

    return (
        <div className="Home">
            <Navbar />

            <main id="main-content">
                {
                    loading ? (
                        <HomeHeroSkeleton />
                    ) : error ? (
                        <section className="Home-Error Container">
                            <div className="State-Card State-Card--error">
                                <span className="State-Icon">
                                    <FilmIcon />
                                </span>
                                <h1>We couldn&apos;t reach the projector</h1>
                                <p>{error}</p>
                                <button
                                    type="button"
                                    className="Button Button--primary"
                                    onClick={() => setHomeReloadToken((current) => current + 1)}
                                >
                                    Try again
                                </button>
                            </div>
                        </section>
                    ) : featured ? (
                        <section className="Home-Hero">
                            {
                                featured.backdrop?.url && (
                                    <div className="Home-Hero-Backdrop" aria-hidden="true">
                                        <img src={featured.backdrop.url} alt="" />
                                    </div>
                                )
                            }

                            <div className="Home-Hero-Shade" aria-hidden="true" />

                            <div className="Home-Hero-Inner Container">
                                <div className="Home-Hero-Copy">
                                    <span className="Home-Hero-Eyebrow">
                                        <SparkleIcon />
                                        Featured this week
                                    </span>

                                    <h1>{featured.title}</h1>

                                    <div className="Home-Hero-Meta">
                                        {
                                            Number.isFinite(featuredRating) && featuredRating > 0 && (
                                                <span className="Home-Hero-Rating">
                                                    <StarIcon />
                                                    {featuredRating.toFixed(1)}
                                                </span>
                                            )
                                        }

                                        {
                                            featured.year && (
                                                <span>{featured.year}</span>
                                            )
                                        }

                                        {
                                            featuredGenres.length > 0 && (
                                                <span>{featuredGenres.join(" · ")}</span>
                                            )
                                        }

                                        {
                                            Number.isFinite(featuredVotes) && featuredVotes > 0 && (
                                                <span className="Home-Hero-Votes">
                                                    {new Intl.NumberFormat("en-US", {
                                                        notation: "compact",
                                                        maximumFractionDigits: 1
                                                    }).format(featuredVotes)} TMDB votes
                                                </span>
                                            )
                                        }
                                    </div>

                                    <p className="Home-Hero-Overview">
                                        {featured.description}
                                    </p>

                                    <div className="Home-Hero-Actions">
                                        <Link
                                            to={`/movie/${featured.id}`}
                                            className="Button Button--primary Home-Hero-Button"
                                        >
                                            View details
                                            <ArrowRightIcon />
                                        </Link>

                                        <FavouriteButton
                                            movieId={featured.id}
                                            title={featured.title}
                                            variant="hero"
                                            className="Home-Hero-Favourite"
                                        />
                                    </div>

                                    <p className="Home-Hero-Note">
                                        Picked from this week&apos;s trending movies on TMDB.
                                    </p>
                                </div>

                                {
                                    featured.poster?.url && (
                                        <div className="Home-Hero-Poster-Wrap" aria-hidden="true">
                                            <div className="Home-Hero-Poster">
                                                <img src={featured.poster.url} alt="" />
                                            </div>
                                            <span className="Home-Hero-Poster-Caption">
                                                <span>CineScope selection</span>
                                                <strong>{featured.title}</strong>
                                            </span>
                                        </div>
                                    )
                                }
                            </div>
                        </section>
                    ) : (
                        <section className="Home-Hero Home-Hero--Fallback">
                            <div className="Home-Hero-Shade" aria-hidden="true" />

                            <div className="Home-Hero-Inner Container">
                                <div className="Home-Hero-Copy">
                                    <span className="Home-Hero-Eyebrow">
                                        <SparkleIcon />
                                        CineScope
                                    </span>

                                    <h1>Discover cinema with intention.</h1>

                                    <p className="Home-Hero-Overview">
                                        Browse the films people are talking about, follow
                                        the people who make them and keep the ones you
                                        love close.
                                    </p>

                                    <div className="Home-Hero-Actions">
                                        <Link to="/movies" className="Button Button--primary">
                                            Browse movies
                                            <ArrowRightIcon />
                                        </Link>

                                        <Link to="/search" className="Button Button--secondary">
                                            <SearchIcon />
                                            Search the catalogue
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </section>
                    )
                }

                <nav className="Home-Quick-Nav Container" aria-label="Quick browse">
                    {
                        QUICK_LINKS.map((item) => {
                            const Icon = item.icon

                            return (
                                <Link to={item.to} className="Home-Quick-Link" key={item.to}>
                                    <span className="Home-Quick-Icon" aria-hidden="true">
                                        <Icon />
                                    </span>

                                    <span className="Home-Quick-Text">
                                        <strong>{item.title}</strong>
                                        <span>{item.description}</span>
                                    </span>

                                    <ArrowRightIcon className="Home-Quick-Arrow" />
                                </Link>
                            )
                        })
                    }
                </nav>

                {
                    !error && (
                        <section className="Home-Discovery" aria-label="Movie discovery">
                            {
                                loading ? (
                                    <>
                                        {
                                            HOME_SECTIONS.map((section) => (
                                                <MovieRow
                                                    key={section.key}
                                                    title={section.title}
                                                    subtitle={section.subtitle}
                                                    eyebrow={section.eyebrow}
                                                    viewAllTo={section.viewAll}
                                                    loading
                                                />
                                            ))
                                        }

                                        <TvShowCarousel
                                            title="Trending TV Shows"
                                            subtitle="The series everyone is watching and talking about right now."
                                            eyebrow="On television"
                                            viewAllTo="/tv"
                                            loading
                                        />

                                        <MovieRow
                                            title="Highest Rated by Genre"
                                            subtitle="Top-rated movies in the genres you love."
                                            eyebrow="Genre spotlight"
                                            loading
                                        />
                                    </>
                                ) : (
                                    <>
                                        {
                                            HOME_SECTIONS.map((section) => (
                                                <MovieRow
                                                    key={section.key}
                                                    title={section.title}
                                                    subtitle={section.subtitle}
                                                    eyebrow={section.eyebrow}
                                                    movies={rows[section.key] || []}
                                                    viewAllTo={section.viewAll}
                                                    error={sectionErrors[section.key] || ""}
                                                    onRetry={() => retrySection(section)}
                                                />
                                            ))
                                        }

                                        <TvShowCarousel
                                            title="Trending TV Shows"
                                            subtitle="The series everyone is watching and talking about right now."
                                            eyebrow="On television"
                                            shows={tvRow}
                                            viewAllTo="/tv"
                                            loading={tvLoading}
                                            error={tvError}
                                            onRetry={() => setTvReloadToken((current) => current + 1)}
                                        />

                                        <MovieRow
                                            title="Highest Rated by Genre"
                                            subtitle={`Top-rated ${selectedGenreName} movies, ranked by TMDB user scores.`}
                                            eyebrow="Genre spotlight"
                                            movies={genreMovies}
                                            viewAllTo={`/movies/genre/${selectedGenreId}`}
                                            loading={genreLoading}
                                            error={genreError}
                                            onRetry={() => setGenreReloadToken((current) => current + 1)}
                                        >
                                            <div
                                                className="Genre-Quick-Filters"
                                                role="group"
                                                aria-label="Choose a genre for highest rated movies"
                                            >
                                                {
                                                    FEATURED_GENRE_NAMES.map((name) => {
                                                        const genre = genres.find(
                                                            (item) => item.name.toLowerCase() === name.toLowerCase()
                                                        )

                                                        if (!genre) return null

                                                        const active = String(genre.id) === String(selectedGenreId)

                                                        return (
                                                            <button
                                                                type="button"
                                                                key={genre.id}
                                                                className={`Genre-Quick-Filter ${active ? "Active" : ""}`}
                                                                onClick={() => setSelectedGenreId(genre.id)}
                                                                aria-pressed={active}
                                                            >
                                                                {genre.name}
                                                            </button>
                                                        )
                                                    })
                                                }

                                                <Link to="/genres" className="Genre-All-Link">
                                                    All genres <span aria-hidden="true">→</span>
                                                </Link>
                                            </div>
                                        </MovieRow>
                                    </>
                                )
                            }

                            <section className="Home-Library-Banner Container">
                                <div className="Home-Library-Banner-Copy">
                                    <span className="Home-Hero-Eyebrow">
                                        <HeartIcon />
                                        Your library
                                    </span>
                                    <h2>Keep the films you love in one place.</h2>
                                    <p>
                                        Save any movie or TV show from CineScope to your
                                        personal favourites and return to it whenever the
                                        mood strikes.
                                    </p>
                                </div>

                                <div className="Home-Library-Banner-Actions">
                                    <Link to="/favourites" className="Button Button--primary">
                                        View favourites
                                    </Link>
                                    <Link to="/search" className="Button Button--ghost">
                                        Find something to watch
                                    </Link>
                                </div>
                            </section>
                        </section>
                    )
                }
            </main>

            <SiteFooter />
        </div>
    )
}

export default Home
