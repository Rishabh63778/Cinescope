import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { fetchGenres } from "../api/movieMetadata.js"
import Navbar from "../components/Navbar.jsx"
import { FEATURED_GENRE_NAMES } from "../constants/movieLists.js"
import "../styles/MovieListing.css"

function GenreHub() {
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
        <div className="MovieListing">
            <Navbar />

            <main className="Listing-Main">
                <header className="Listing-Header">
                    <Link to="/home" className="Back-Link">
                        ← Back to Home
                    </Link>

                    <span className="Listing-Eyebrow">Genre rankings</span>
                    <h1>Highest Rated by Genre</h1>
                    <p className="Listing-Description">
                        Pick a genre to explore its best-reviewed movies. Every genre
                        list is ranked by TMDB user scores, with ratings, posters and
                        release details in one view.
                    </p>
                    <p className="Listing-Disclaimer">
                        <strong>TMDB-based ranking.</strong> These lists are built from
                        TMDB user ratings and vote counts, not IMDb&apos;s Top 250.
                    </p>
                </header>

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
                        <div className="Listing-State Listing-State--Error">
                            <h2>Couldn&apos;t load genres</h2>
                            <p>{error}</p>
                            <button
                                type="button"
                                onClick={() => setReloadToken((current) => current + 1)}
                            >
                                Try again
                            </button>
                        </div>
                    ) : featuredGenres.length === 0 ? (
                        <div className="Listing-State">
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
                                        <div>
                                            <h2>{genre.name}</h2>
                                            <p>Highest rated {genre.name.toLowerCase()} movies</p>
                                        </div>
                                        <span className="Genre-Hub-Arrow" aria-hidden="true">
                                            →
                                        </span>
                                    </Link>
                                ))
                            }
                        </div>
                    )
                }
            </main>

            <footer className="Listing-Attribution">
                Movie data provided by{" "}
                <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">
                    TMDB
                </a>
                . This product uses the TMDB API but is not endorsed or certified by TMDB.
            </footer>
        </div>
    )
}

export default GenreHub
