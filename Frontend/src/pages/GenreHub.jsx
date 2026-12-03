import { useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { fetchGenres } from "../api/movieMetadata.js"
import Navbar from "../components/Navbar.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    FilmIcon,
    SparkleIcon
} from "../components/Icons.jsx"
import { FEATURED_GENRE_NAMES } from "../constants/movieLists.js"
import "../styles/MovieListing.css"

function GenreHub() {
    const [genres, setGenres] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [reloadToken, setReloadToken] = useState(0)
    const tabsRef = useRef(null)

    useEffect(() => {
        const tabs = tabsRef.current
        const activeTab = tabs?.querySelector(".is-active")

        if (!tabs || !activeTab) return

        const tabsRect = tabs.getBoundingClientRect()
        const tabRect = activeTab.getBoundingClientRect()

        tabs.scrollLeft = Math.max(
            0,
            tabs.scrollLeft
                + (tabRect.left - tabsRect.left)
                - (tabs.clientWidth - tabRect.width) / 2
        )
    }, [])

    useEffect(() => {
        let cancelled = false

        const loadGenres = async () => {
            setLoading(true)
            setError("")

            try {
                const result = await fetchGenres()

                if (!cancelled) {
                    setGenres(result)
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err.response?.data?.message
                        || "Unable to load genres right now."
                    )
                }
            } finally {
                if (!cancelled) {
                    setLoading(false)
                }
            }
        }

        loadGenres()

        return () => {
            cancelled = true
        }
    }, [reloadToken])

    const featuredGenres = useMemo(() => {
        const byName = new Map(
            genres.map((genre) => [genre.name.toLowerCase(), genre])
        )

        return FEATURED_GENRE_NAMES
            .map((name) => byName.get(name.toLowerCase()))
            .filter(Boolean)
    }, [genres])

    return (
        <div className="MovieListing Genre-Hub">
            <Navbar />

            <main id="main-content" className="Listing-Main">
                <header className="Listing-Header Listing-Header--Hub">
                    <div className="Listing-Header-Glow" aria-hidden="true" />

                    <Link to="/home" className="Listing-Back">
                        <ArrowLeftIcon />
                        Back to home
                    </Link>

                    <div className="Listing-Header-Top">
                        <div className="Listing-Header-Copy">
                            <span className="Listing-Eyebrow">
                                <SparkleIcon />
                                Genre rankings
                            </span>

                            <h1>Highest Rated by Genre</h1>
                            <p className="Listing-Description">
                                Pick a genre to explore its best-reviewed movies. Every genre
                                list is ranked by TMDB user scores, with ratings, posters and
                                release details in one considered view.
                            </p>
                        </div>

                        <div className="Listing-Header-Aside" aria-hidden="true">
                            <span className="Listing-Header-Aside-Icon">
                                <FilmIcon />
                            </span>
                            <span className="Listing-Header-Aside-Label">
                                {loading
                                    ? "Gathering genres"
                                    : `${featuredGenres.length} curated collections`}
                            </span>
                            <strong>Ranked by TMDB user scores</strong>
                        </div>
                    </div>

                    <p className="Listing-Disclaimer">
                        <strong>TMDB-based ranking.</strong> These lists are built from
                        TMDB user ratings and vote counts, not IMDb&apos;s Top 250.
                    </p>

                    <nav ref={tabsRef} className="Listing-Tabs" aria-label="Movie pages">
                        <Link to="/movies">All movies</Link>
                        <Link to="/movies/top-rated">Top rated</Link>
                        <Link to="/movies/trending">Trending</Link>
                        <Link to="/genres" className="is-active" aria-current="page">
                            Genres
                        </Link>
                    </nav>
                </header>

                <section className="Genre-Hub-Section" aria-live="polite">
                    <div className="Genre-Hub-Section-Header">
                        <div>
                            <span className="Eyebrow">Find your mood</span>
                            <h2>Choose a genre</h2>
                        </div>

                        {
                            !loading && !error && featuredGenres.length > 0 && (
                                <span className="Genre-Hub-Count">
                                    {featuredGenres.length} collections
                                </span>
                            )
                        }
                    </div>

                    {
                        loading ? (
                            <div className="Genre-Hub-Grid" aria-hidden="true">
                                {
                                    Array.from({ length: 12 }).map((_, index) => (
                                        <div className="Genre-Hub-Skeleton" key={index}>
                                            <div className="Skeleton-Block Genre-Hub-Skeleton-Line" />
                                            <div className="Skeleton-Block Genre-Hub-Skeleton-Line Genre-Hub-Skeleton-Line--Short" />
                                        </div>
                                    ))
                                }
                            </div>
                        ) : error ? (
                            <div className="State-Card State-Card--error Listing-State">
                                <span className="State-Icon">
                                    <FilmIcon />
                                </span>
                                <h2>Couldn&apos;t load genres</h2>
                                <p>{error}</p>
                                <button
                                    type="button"
                                    className="Button Button--primary"
                                    onClick={() => setReloadToken((current) => current + 1)}
                                >
                                    Try again
                                </button>
                            </div>
                        ) : featuredGenres.length === 0 ? (
                            <div className="State-Card Listing-State">
                                <span className="State-Icon">
                                    <FilmIcon />
                                </span>
                                <h2>No genres available</h2>
                                <p>TMDB did not return any genre data. Please try again later.</p>
                            </div>
                        ) : (
                            <div className="Genre-Hub-Grid">
                                {
                                    featuredGenres.map((genre, index) => (
                                        <Link
                                            to={`/movies/genre/${genre.id}`}
                                            className="Genre-Hub-Card"
                                            key={genre.id}
                                        >
                                            <span className="Genre-Hub-Number">
                                                {String(index + 1).padStart(2, "0")}
                                            </span>
                                            <span className="Genre-Hub-Copy">
                                                <h2>{genre.name}</h2>
                                                <p>Highest rated {genre.name.toLowerCase()} movies</p>
                                            </span>
                                            <ArrowRightIcon className="Genre-Hub-Arrow" />
                                        </Link>
                                    ))
                                }
                            </div>
                        )
                    }
                </section>
            </main>

            <SiteFooter />
        </div>
    )
}

export default GenreHub
