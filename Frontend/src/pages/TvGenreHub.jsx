import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { fetchTvGenres } from "../api/tvMetadata.js"
import Navbar from "../components/Navbar.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    SparkleIcon,
    TvIcon
} from "../components/Icons.jsx"
import "../styles/MovieListing.css"
import "../styles/TvListing.css"

function TvGenreHub() {
    const [genres, setGenres] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [reloadToken, setReloadToken] = useState(0)

    useEffect(() => {
        let cancelled = false

        const loadGenres = async () => {
            setLoading(true)
            setError("")

            try {
                const result = await fetchTvGenres()

                if (!cancelled) {
                    setGenres(result)
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err.response?.data?.message
                        || "Unable to load TV genres right now."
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

    return (
        <div className="MovieListing Genre-Hub TvGenre-Hub">
            <Navbar />

            <main id="main-content" className="Listing-Main">
                <header className="Listing-Header Listing-Header--Hub">
                    <div className="Listing-Header-Glow" aria-hidden="true" />

                    <Link to="/tv" className="Listing-Back">
                        <ArrowLeftIcon />
                        Back to TV
                    </Link>

                    <div className="Listing-Header-Top">
                        <div className="Listing-Header-Copy">
                            <span className="Listing-Eyebrow">
                                <TvIcon />
                                TV genre rankings
                            </span>

                            <h1>Highest Rated TV by Genre</h1>
                            <p className="Listing-Description">
                                Pick a genre to explore its best-reviewed series. Every
                                list is ranked by TMDB user scores, with ratings,
                                posters and first-air details in one considered view.
                            </p>
                        </div>

                        <div className="Listing-Header-Aside" aria-hidden="true">
                            <span className="Listing-Header-Aside-Icon">
                                <TvIcon />
                            </span>
                            <span className="Listing-Header-Aside-Label">
                                {loading
                                    ? "Gathering genres"
                                    : `${genres.length} TV collections`}
                            </span>
                            <strong>Ranked by TMDB user scores</strong>
                        </div>
                    </div>

                    <p className="Listing-Disclaimer">
                        <strong>TMDB-based ranking.</strong> These lists are built from
                        TMDB user ratings and vote counts, not an IMDb ranking.
                    </p>

                    <nav className="Listing-Tabs" aria-label="TV pages">
                        <Link to="/tv">All TV</Link>
                        <Link to="/tv/browse/top-rated">Top rated</Link>
                        <Link to="/tv/browse/trending">Trending</Link>
                        <Link to="/tv/genres" className="is-active" aria-current="page">
                            Genres
                        </Link>
                        <span className="TvGenre-Movies-Link">
                            <Link to="/movies">
                                Movies
                                <ArrowRightIcon />
                            </Link>
                        </span>
                    </nav>
                </header>

                <section className="Genre-Hub-Section" aria-live="polite">
                    <div className="Genre-Hub-Section-Header">
                        <div>
                            <span className="Eyebrow">Find your next binge</span>
                            <h2>Choose a TV genre</h2>
                        </div>

                        {
                            !loading && !error && genres.length > 0 && (
                                <span className="Genre-Hub-Count">
                                    {genres.length} collections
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
                                    <TvIcon />
                                </span>
                                <h2>Couldn&apos;t load TV genres</h2>
                                <p>{error}</p>
                                <button
                                    type="button"
                                    className="Button Button--primary"
                                    onClick={() => setReloadToken((current) => current + 1)}
                                >
                                    Try again
                                </button>
                            </div>
                        ) : genres.length === 0 ? (
                            <div className="State-Card Listing-State">
                                <span className="State-Icon">
                                    <SparkleIcon />
                                </span>
                                <h2>No TV genres available</h2>
                                <p>TMDB did not return any TV genre data. Please try again later.</p>
                            </div>
                        ) : (
                            <div className="Genre-Hub-Grid">
                                {
                                    genres.map((genre, index) => (
                                        <Link
                                            to={`/tv/genre/${genre.id}`}
                                            className="Genre-Hub-Card"
                                            key={genre.id}
                                        >
                                            <span className="Genre-Hub-Number">
                                                {String(index + 1).padStart(2, "0")}
                                            </span>
                                            <span className="Genre-Hub-Copy">
                                                <h2>{genre.name}</h2>
                                                <p>Highest rated {genre.name.toLowerCase()} series</p>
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

export default TvGenreHub
