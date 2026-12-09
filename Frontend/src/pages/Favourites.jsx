import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import api from "../api/axios.js"
import MovieCard from "../components/MovieCard.jsx"
import Navbar from "../components/Navbar.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import TvCard from "../components/TvCard.jsx"
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    FilmIcon,
    HeartIcon,
    SearchIcon,
    TvIcon,
    UserIcon
} from "../components/Icons.jsx"
import "../styles/Favourites.css"

const FILTERS = [
    { key: "all", label: "All titles" },
    { key: "movie", label: "Movies" },
    { key: "tv", label: "TV shows" }
]

const getMediaType = (item) => (
    item?.mediaType === "tv" ? "tv" : "movie"
)

function Favourites() {
    const [favourites, setFavourites] = useState([])
    const [filter, setFilter] = useState("all")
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

    const handleFavouriteToggle = (id, mediaType) => (nowFavourite) => {
        if (nowFavourite) return

        setFavourites((current) => (
            current.filter((item) => !(
                Number(item.id) === Number(id)
                && getMediaType(item) === mediaType
            ))
        ))
    }

    const movieCount = favourites.filter((item) => getMediaType(item) === "movie").length
    const tvCount = favourites.filter((item) => getMediaType(item) === "tv").length
    const filterCounts = {
        all: favourites.length,
        movie: movieCount,
        tv: tvCount
    }
    const visibleFavourites = filter === "all"
        ? favourites
        : favourites.filter((item) => getMediaType(item) === filter)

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
                                The movies and TV shows you have saved. Remove one at
                                any time using the heart on its poster.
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

                    {
                        !loading && !unauthorized && !error && favourites.length > 0 && (
                            <div
                                className="Favourites-Filters"
                                role="group"
                                aria-label="Filter favourites by media type"
                            >
                                {
                                    FILTERS.map((item) => (
                                        <button
                                            key={item.key}
                                            type="button"
                                            className={
                                                filter === item.key
                                                    ? "Favourites-Filter is-active"
                                                    : "Favourites-Filter"
                                            }
                                            aria-pressed={filter === item.key}
                                            onClick={() => setFilter(item.key)}
                                        >
                                            {item.key === "movie" && <FilmIcon />}
                                            {item.key === "tv" && <TvIcon />}
                                            {item.label}
                                            <span>{filterCounts[item.key]}</span>
                                        </button>
                                    ))
                                }
                            </div>
                        )
                    }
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
                                    Tap the heart on any movie or TV show to keep it
                                    here. Start with what everyone is watching today.
                                </p>
                                <div className="Favourites-State-Actions">
                                    <Link to="/movies" className="Button Button--primary">
                                        Browse movies
                                        <ArrowRightIcon />
                                    </Link>
                                    <Link to="/tv" className="Button Button--secondary">
                                        <TvIcon />
                                        Browse TV shows
                                    </Link>
                                    <Link to="/search" className="Button Button--ghost">
                                        <SearchIcon />
                                        Search the catalogue
                                    </Link>
                                </div>
                            </div>
                        ) : visibleFavourites.length === 0 ? (
                            <div className="State-Card Favourites-State">
                                <span className="State-Icon">
                                    {filter === "tv" ? <TvIcon /> : <FilmIcon />}
                                </span>
                                <h2>
                                    No {filter === "tv" ? "TV shows" : "movies"} saved yet
                                </h2>
                                <p>
                                    You have saved other titles, but none in this
                                    category. Switch the filter or find something new.
                                </p>
                                <div className="Favourites-State-Actions">
                                    <button
                                        type="button"
                                        className="Button Button--primary"
                                        onClick={() => setFilter("all")}
                                    >
                                        Show all titles
                                    </button>
                                    <Link
                                        to={filter === "tv" ? "/tv" : "/movies"}
                                        className="Button Button--ghost"
                                    >
                                        Browse {filter === "tv" ? "TV" : "movies"}
                                    </Link>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="Movie-Grid">
                                    {
                                        visibleFavourites.map((item) => {
                                            const mediaType = getMediaType(item)

                                            return mediaType === "tv" ? (
                                                <TvCard
                                                    key={`tv:${item.id}`}
                                                    show={item}
                                                    onFavouriteToggle={
                                                        handleFavouriteToggle(item.id, mediaType)
                                                    }
                                                />
                                            ) : (
                                                <MovieCard
                                                    key={`movie:${item.id}`}
                                                    movie={item}
                                                    onFavouriteToggle={
                                                        handleFavouriteToggle(item.id, mediaType)
                                                    }
                                                />
                                            )
                                        })
                                    }
                                </div>

                                <div className="Favourites-Footer-Note">
                                    <p>
                                        Missing something? Search the catalogue and tap the
                                        heart on any title to add it back.
                                    </p>
                                    <Link to="/search" className="Button Button--ghost Button--sm">
                                        <SearchIcon />
                                        Find more titles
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
