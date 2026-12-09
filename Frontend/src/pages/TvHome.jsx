import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import api from "../api/axios.js"
import { fetchTvGenres } from "../api/tvMetadata.js"
import FavouriteButton from "../components/FavouriteButton.jsx"
import Navbar from "../components/Navbar.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import TvShowCarousel from "../components/TvShowCarousel.jsx"
import {
    ArrowRightIcon,
    FilmIcon,
    HeartIcon,
    SearchIcon,
    SparkleIcon,
    StarIcon,
    TvIcon
} from "../components/Icons.jsx"
import {
    FEATURED_TV_GENRE_NAMES,
    TV_HOME_SECTIONS
} from "../constants/tvLists.js"
import "../styles/Home.css"
import "../styles/MovieRow.css"
import "../styles/TvHome.css"

const DEFAULT_TV_GENRE_ID = 10759

const QUICK_LINKS = [
    {
        title: "Browse all TV",
        description: "Trending, popular and currently airing series.",
        to: "/tv/browse/trending",
        icon: TvIcon
    },
    {
        title: "TV genres",
        description: "Find a series by mood and genre.",
        to: "/tv/genres",
        icon: SparkleIcon
    },
    {
        title: "Top rated TV",
        description: "The highest-scoring series on TMDB.",
        to: "/tv/browse/top-rated",
        icon: StarIcon
    },
    {
        title: "Search the catalogue",
        description: "Movies, TV shows and the people behind them.",
        to: "/search",
        icon: SearchIcon
    },
    {
        title: "Switch to movies",
        description: "Return to the film catalogue.",
        to: "/movies",
        icon: FilmIcon
    }
]

function TvHomeHeroSkeleton() {
    return (
        <section
            className="Home-Hero Home-Hero--Skeleton"
            aria-label="Loading featured TV show"
        >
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

function TvHome() {
    const [rows, setRows] = useState({})
    const [sectionErrors, setSectionErrors] = useState({})
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [reloadToken, setReloadToken] = useState(0)

    const [genres, setGenres] = useState([])
    const [selectedGenreId, setSelectedGenreId] = useState(DEFAULT_TV_GENRE_ID)
    const [genreShows, setGenreShows] = useState([])
    const [genreLoading, setGenreLoading] = useState(true)
    const [genreError, setGenreError] = useState("")
    const [genreReloadToken, setGenreReloadToken] = useState(0)

    useEffect(() => {
        let cancelled = false

        const fetchHome = async () => {
            setLoading(true)
            setError("")
            setSectionErrors({})

            const responses = await Promise.allSettled(
                TV_HOME_SECTIONS.map((section) => (
                    api.get("/tv", { params: section.params })
                ))
            )

            if (cancelled) return

            const nextRows = {}
            const nextErrors = {}
            let successfulRequests = 0

            responses.forEach((response, index) => {
                const section = TV_HOME_SECTIONS[index]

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
                setError("Unable to load TV shows right now. Please try again.")
            }

            setLoading(false)
        }

        fetchHome()

        return () => {
            cancelled = true
        }
    }, [reloadToken])

    useEffect(() => {
        let cancelled = false

        fetchTvGenres()
            .then((result) => {
                if (cancelled) return

                setGenres(result)

                if (result.length > 0) {
                    setSelectedGenreId((current) => (
                        result.some((genre) => String(genre.id) === String(current))
                            ? current
                            : result[0].id
                    ))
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

        const fetchGenreShows = async () => {
            setGenreLoading(true)
            setGenreError("")

            try {
                const response = await api.get(`/tv/genre/${selectedGenreId}`, {
                    signal: controller.signal
                })

                if (!cancelled) {
                    setGenreShows(response.data?.data?.results || [])
                }
            } catch (err) {
                if (cancelled) return

                if (err.code === "ERR_CANCELED" || err.name === "CanceledError") {
                    return
                }

                setGenreShows([])
                setGenreError(
                    err.response?.data?.message
                    || "Unable to load TV genre rankings right now."
                )
            } finally {
                if (!cancelled) {
                    setGenreLoading(false)
                }
            }
        }

        fetchGenreShows()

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
            const response = await api.get("/tv", { params: section.params })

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

    const featured = rows.trending?.find((show) => show.backdrop?.url)
        || rows.trending?.[0]
        || null

    const selectedGenre = genres.find(
        (genre) => String(genre.id) === String(selectedGenreId)
    )
    const selectedGenreName = selectedGenre?.name || "Action & Adventure"

    const featuredRating = Number(featured?.rating)
    const featuredGenres = featured?.genre?.slice(0, 2) || []
    const featuredVotes = Number(featured?.voteCount)

    return (
        <div className="Home Tv-Home">
            <Navbar />

            <main id="main-content">
                {
                    loading ? (
                        <TvHomeHeroSkeleton />
                    ) : error ? (
                        <section className="Home-Error Container">
                            <div className="State-Card State-Card--error">
                                <span className="State-Icon">
                                    <TvIcon />
                                </span>
                                <h1>We couldn&apos;t reach the TV schedule</h1>
                                <p>{error}</p>
                                <button
                                    type="button"
                                    className="Button Button--primary"
                                    onClick={() => setReloadToken((current) => current + 1)}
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
                                        <TvIcon />
                                        Featured TV this week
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
                                            to={`/tv/${featured.id}`}
                                            className="Button Button--primary Home-Hero-Button"
                                        >
                                            View series
                                            <ArrowRightIcon />
                                        </Link>

                                        <FavouriteButton
                                            movieId={featured.id}
                                            mediaType="tv"
                                            title={featured.title}
                                            variant="hero"
                                            className="Home-Hero-Favourite"
                                        />
                                    </div>

                                    <p className="Home-Hero-Note">
                                        Picked from this week&apos;s trending TV shows on TMDB.
                                        {" "}
                                        <Link to="/movies" className="Tv-Home-Inline-Link">
                                            Looking for movies?
                                        </Link>
                                    </p>
                                </div>

                                {
                                    featured.poster?.url && (
                                        <div className="Home-Hero-Poster-Wrap" aria-hidden="true">
                                            <div className="Home-Hero-Poster">
                                                <img src={featured.poster.url} alt="" />
                                            </div>
                                            <span className="Home-Hero-Poster-Caption">
                                                <span>CineScope TV selection</span>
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
                                        <TvIcon />
                                        CineScope TV
                                    </span>

                                    <h1>Series worth staying in for.</h1>

                                    <p className="Home-Hero-Overview">
                                        Discover trending, popular and currently airing
                                        shows, then keep the ones you love close.
                                    </p>

                                    <div className="Home-Hero-Actions">
                                        <Link to="/tv/browse/trending" className="Button Button--primary">
                                            Browse TV shows
                                            <ArrowRightIcon />
                                        </Link>

                                        <Link to="/movies" className="Button Button--secondary">
                                            <FilmIcon />
                                            Switch to movies
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </section>
                    )
                }

                <nav className="Home-Quick-Nav Container" aria-label="TV quick browse">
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
                        <section className="Home-Discovery" aria-label="TV discovery">
                            {
                                loading ? (
                                    <>
                                        {
                                            TV_HOME_SECTIONS.map((section) => (
                                                <TvShowCarousel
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
                                            title="Highest Rated by Genre"
                                            subtitle="Top-rated series in the genres you love."
                                            eyebrow="Genre spotlight"
                                            loading
                                        />
                                    </>
                                ) : (
                                    <>
                                        {
                                            TV_HOME_SECTIONS.map((section) => (
                                                <TvShowCarousel
                                                    key={section.key}
                                                    title={section.title}
                                                    subtitle={section.subtitle}
                                                    eyebrow={section.eyebrow}
                                                    shows={rows[section.key] || []}
                                                    viewAllTo={section.viewAll}
                                                    error={sectionErrors[section.key] || ""}
                                                    onRetry={() => retrySection(section)}
                                                />
                                            ))
                                        }

                                        <TvShowCarousel
                                            title="Highest Rated by Genre"
                                            subtitle={`Top-rated ${selectedGenreName} series, ranked by TMDB user scores.`}
                                            eyebrow="Genre spotlight"
                                            shows={genreShows}
                                            viewAllTo={`/tv/genre/${selectedGenreId}`}
                                            loading={genreLoading}
                                            error={genreError}
                                            onRetry={() => setGenreReloadToken((current) => current + 1)}
                                        >
                                            <div
                                                className="Genre-Quick-Filters"
                                                role="group"
                                                aria-label="Choose a TV genre for highest rated shows"
                                            >
                                                {
                                                    FEATURED_TV_GENRE_NAMES.map((name) => {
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

                                                <Link to="/tv/genres" className="Genre-All-Link">
                                                    All TV genres <span aria-hidden="true">→</span>
                                                </Link>
                                            </div>
                                        </TvShowCarousel>
                                    </>
                                )
                            }

                            <section className="Home-Library-Banner Container">
                                <div className="Home-Library-Banner-Copy">
                                    <span className="Home-Hero-Eyebrow">
                                        <HeartIcon />
                                        Your library
                                    </span>
                                    <h2>Movies and TV, together in one place.</h2>
                                    <p>
                                        Save any film or series from CineScope to your
                                        personal favourites and return whenever the mood
                                        strikes.
                                    </p>
                                </div>

                                <div className="Home-Library-Banner-Actions">
                                    <Link to="/favourites" className="Button Button--primary">
                                        View favourites
                                    </Link>
                                    <Link to="/movies" className="Button Button--ghost">
                                        Switch to movies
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

export default TvHome
