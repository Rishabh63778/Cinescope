import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import api from "../api/axios.js"
import MovieCard from "../components/MovieCard.jsx"
import Navbar from "../components/Navbar.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    FilmIcon,
    HeartIcon,
    SearchIcon,
    UserIcon
} from "../components/Icons.jsx"
import "../styles/Favourites.css"

function Favourites() {
    const [favourites, setFavourites] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [unauthorized, setUnauthorized] = useState(false)
    const [reloadToken, setReloadToken] = useState(0)

    useEffect(() => {
        let cancelled = false

        const fetchFavourites = async () => {
            setLoading(true)
            setError("")
            setUnauthorized(false)

            try {
                const response = await api.get("/favourites")

                if (!cancelled) {
                    setFavourites(
                        Array.isArray(response.data?.data) ? response.data.data : []
                    )
                }
            } catch (err) {
                if (cancelled) return

                if (err.response?.status === 401) {
                    setUnauthorized(true)
                } else {
                    setError(
                        err.response?.data?.message || "Unable to load favourites right now."
                    )
                }
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        fetchFavourites()

        return () => {
            cancelled = true
        }
    }, [reloadToken])

    const handleFavouriteToggle = (movieId) => (nowFavourite) => {
        if (nowFavourite) return

        setFavourites((current) => (
            current.filter((movie) => movie.id !== movieId)
        ))
    }

    const renderSkeleton = () => (
        <div className="Favourites-Skeleton-Grid" aria-hidden="true">
            {
                Array.from({ length: 8 }).map((_, index) => (
                    <div className="Favourites-Skeleton-Card" key={index}>
                        <div className="Skeleton-Block Favourites-Skeleton-Poster" />
                        <div className="Skeleton-Block Favourites-Skeleton-Line" />
                        <div className="Skeleton-Block Favourites-Skeleton-Line Favourites-Skeleton-Line--Short" />
                    </div>
                ))
            }
        </div>
    )

    return (
        <div className="Favourites-Page">
            <Navbar />

            <main id="main-content" className="Favourites-Main">
                <header className="Favourites-Header">
                    <Link to="/home" className="Favourites-Back">
                        <ArrowLeftIcon />
                        Back to home
                    </Link>

                    <div className="Favourites-Header-Row">
                        <div>
                            <span className="Eyebrow">Your library</span>
                            <h1>My favourites</h1>
                            <p>
                                The films you have saved. Remove one at any time using
                                the heart on its poster.
                            </p>
                        </div>

                        {
                            !loading && !unauthorized && !error
                                && favourites.length > 0 && (
                                    <span className="Badge Badge--accent Favourites-Count">
                                        {favourites.length} saved
                                    </span>
                                )
                        }
                    </div>
                </header>

                <section
                    className="Favourites-Content"
                    aria-live="polite"
                    aria-busy={loading}
                >
                    {
                        loading ? (
                            renderSkeleton()
                        ) : unauthorized ? (
                            <div className="State-Card State-Card--error Favourites-State">
                                <span className="State-Icon">
                                    <UserIcon />
                                </span>
                                <h2>Please sign in</h2>
                                <p>You need an account to view and save favourite movies.</p>
                                <Link to="/login" className="Button Button--primary">
                                    Sign in
                                </Link>
                            </div>
                        ) : error ? (
                            <div className="State-Card State-Card--error Favourites-State">
                                <span className="State-Icon">
                                    <FilmIcon />
                                </span>
                                <h2>Couldn&apos;t load your favourites</h2>
                                <p>{error}</p>
                                <button
                                    type="button"
                                    className="Button Button--primary"
                                    onClick={() => setReloadToken((current) => current + 1)}
                                >
                                    Try again
                                </button>
                            </div>
                        ) : favourites.length === 0 ? (
                            <div className="State-Card Favourites-State">
                                <span className="State-Icon">
                                    <HeartIcon />
                                </span>
                                <h2>Your library is waiting</h2>
                                <p>
                                    Tap the heart on any movie to keep it here. Start with
                                    today&apos;s most popular films.
                                </p>
                                <div className="Favourites-State-Actions">
                                    <Link to="/movies" className="Button Button--primary">
                                        Browse movies
                                        <ArrowRightIcon />
                                    </Link>
                                    <Link to="/search" className="Button Button--ghost">
                                        <SearchIcon />
                                        Search the catalogue
                                    </Link>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="Movie-Grid">
                                    {
                                        favourites.map((movie) => (
                                            <MovieCard
                                                key={movie.id}
                                                movie={movie}
                                                onFavouriteToggle={handleFavouriteToggle(movie.id)}
                                            />
                                        ))
                                    }
                                </div>

                                <div className="Favourites-Footer-Note">
                                    <p>
                                        Missing something? Search the catalogue and tap the
                                        heart on any film to add it back.
                                    </p>
                                    <Link to="/search" className="Button Button--ghost Button--sm">
                                        <SearchIcon />
                                        Find more films
                                    </Link>
                                </div>
                            </>
                        )
                    }
                </section>
            </main>

            <SiteFooter />
        </div>
    )
}

export default Favourites
