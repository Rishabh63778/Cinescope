import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import api from "../api/axios.js"
import MovieCard from "../components/MovieCard.jsx"
import Navbar from "../components/Navbar.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import {
    ArrowLeftIcon,
    CalendarIcon,
    ExternalLinkIcon,
    FilmIcon
} from "../components/Icons.jsx"
import {
    COLLECTION_SORT_OPTIONS,
    sortCollectionMovies
} from "../utils/collectionSort.js"
import "../styles/CollectionDetails.css"

const getYear = (value) => {
    const year = Number(String(value || "").slice(0, 4))

    return Number.isFinite(year) && year > 0 ? year : null
}

const getYearRange = (firstDate, lastDate) => {
    const firstYear = getYear(firstDate)
    const lastYear = getYear(lastDate)

    if (!firstYear && !lastYear) return null
    if (!firstYear) return String(lastYear)
    if (!lastYear) return String(firstYear)

    return firstYear === lastYear
        ? String(firstYear)
        : `${firstYear}–${lastYear}`
}

const getCollectionError = (error) => {
    if (error.response?.status === 404) {
        return "We couldn't find that collection."
    }

    if (error.response?.status === 400) {
        return "That collection address isn't valid."
    }

    return error.response?.data?.message || "Unable to load this collection right now."
}

function CollectionSkeleton() {
    return (
        <div className="Collection-Skeleton" role="status" aria-live="polite">
            <span className="Sr-Only">Loading collection details…</span>

            <div className="Collection-Hero Collection-Hero--Skeleton" aria-hidden="true">
                <div className="Collection-Container">
                    <div className="Skeleton-Block Collection-Skeleton-Back" />

                    <div className="Collection-Hero-Grid">
                        <div className="Skeleton-Block Collection-Skeleton-Poster" />

                        <div className="Collection-Skeleton-Info">
                            <div className="Skeleton-Block Collection-Skeleton-Eyebrow" />
                            <div className="Skeleton-Block Collection-Skeleton-Title" />
                            <div className="Skeleton-Block Collection-Skeleton-Line Collection-Skeleton-Line--Short" />
                            <div className="Skeleton-Block Collection-Skeleton-Line" />
                            <div className="Skeleton-Block Collection-Skeleton-Line" />
                            <div className="Skeleton-Block Collection-Skeleton-Line Collection-Skeleton-Line--Medium" />
                            <div className="Skeleton-Block Collection-Skeleton-Button" />
                        </div>
                    </div>
                </div>
            </div>

            <div className="Collection-Container Collection-Skeleton-Films" aria-hidden="true">
                <div className="Skeleton-Block Collection-Skeleton-Header" />

                <div className="Collection-Skeleton-Grid">
                    {
                        Array.from({ length: 10 }).map((_, index) => (
                            <div className="Collection-Skeleton-Card" key={index}>
                                <div className="Skeleton-Block Collection-Skeleton-Card-Poster" />
                                <div className="Skeleton-Block Collection-Skeleton-Card-Line" />
                                <div className="Skeleton-Block Collection-Skeleton-Card-Line Collection-Skeleton-Card-Line--Short" />
                            </div>
                        ))
                    }
                </div>
            </div>
        </div>
    )
}

function CollectionDetailsView({ collectionId }) {
    const navigate = useNavigate()

    const [collection, setCollection] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [reloadToken, setReloadToken] = useState(0)
    const [sortBy, setSortBy] = useState("collection")
    const [heroBackdropFailed, setHeroBackdropFailed] = useState(false)
    const [heroPosterFailed, setHeroPosterFailed] = useState(false)
    const [posterFailed, setPosterFailed] = useState(false)

    useEffect(() => {
        let cancelled = false
        const controller = new AbortController()

        const fetchCollection = async () => {
            setLoading(true)
            setError("")
            setCollection(null)

            window.scrollTo(0, 0)

            try {
                const response = await api.get(`/collections/${collectionId}`, {
                    signal: controller.signal
                })

                if (!cancelled) {
                    setCollection(response.data.data)
                }
            } catch (requestError) {
                if (cancelled) return

                if (
                    requestError.code === "ERR_CANCELED"
                    || requestError.name === "CanceledError"
                ) {
                    return
                }

                setError(getCollectionError(requestError))
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        fetchCollection()

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [collectionId, reloadToken])

    const movies = useMemo(
        () => sortCollectionMovies(collection?.parts, sortBy),
        [collection, sortBy]
    )

    const handleBack = () => {
        if (window.history.state?.idx > 0) {
            navigate(-1)
        } else {
            navigate("/movies")
        }
    }

    if (loading) {
        return (
            <div className="Collection-Page">
                <Navbar />

                <main id="main-content">
                    <CollectionSkeleton />
                </main>

                <SiteFooter />
            </div>
        )
    }

    if (error || !collection) {
        return (
            <div className="Collection-Page">
                <Navbar />

                <main id="main-content" className="Collection-State-Main">
                    <div className="State-Card State-Card--error">
                        <span className="State-Icon">
                            <FilmIcon />
                        </span>

                        <h1>{error || "Collection not found"}</h1>

                        <p>
                            The collection you are looking for may have moved, or
                            TMDB&apos;s catalogue is temporarily unavailable.
                        </p>

                        <div className="Collection-State-Actions">
                            <button
                                type="button"
                                className="Button Button--primary"
                                onClick={() => setReloadToken((current) => current + 1)}
                            >
                                Try again
                            </button>

                            <button
                                type="button"
                                className="Button Button--ghost"
                                onClick={handleBack}
                            >
                                Go back
                            </button>

                            <Link to="/movies" className="Button Button--ghost">
                                Browse movies
                            </Link>
                        </div>
                    </div>
                </main>

                <SiteFooter />
            </div>
        )
    }

    const parts = collection.parts || []
    const movieCount = Number(collection.movieCount) || parts.length
    const yearRange = getYearRange(
        collection.firstReleaseDate,
        collection.lastReleaseDate
    )
    const overview = collection.overview?.trim()
    const collectionTmdbUrl = collection.tmdbUrl
        || `https://www.themoviedb.org/collection/${collection.id}`
    const posterUrl = posterFailed ? null : collection.poster?.url
    const heroImageUrl = !heroBackdropFailed && collection.backdrop?.url
        ? collection.backdrop.url
        : (!heroPosterFailed ? collection.poster?.url : null)

    const handleHeroImageError = () => {
        if (!heroBackdropFailed && collection.backdrop?.url) {
            setHeroBackdropFailed(true)
        } else {
            setHeroPosterFailed(true)
        }
    }

    return (
        <div className="Collection-Page">
            <Navbar />

            <main id="main-content">
                <article>
                    <header className="Collection-Hero">
                        {
                            heroImageUrl && (
                                <div className="Collection-Hero-Backdrop" aria-hidden="true">
                                    <img
                                        src={heroImageUrl}
                                        alt=""
                                        onError={handleHeroImageError}
                                    />
                                </div>
                            )
                        }

                        <div className="Collection-Hero-Shade" aria-hidden="true" />

                        <div className="Collection-Container">
                            <div className="Collection-Hero-Top">
                                <button
                                    type="button"
                                    className="Collection-Back"
                                    onClick={handleBack}
                                    aria-label="Go back to the previous page"
                                >
                                    <ArrowLeftIcon />
                                    Back
                                </button>

                                <nav
                                    className="Breadcrumb Collection-Breadcrumb"
                                    aria-label="Breadcrumb"
                                >
                                    <Link to="/home">Home</Link>
                                    <span aria-hidden="true">/</span>
                                    <Link to="/movies">Movies</Link>
                                    <span aria-hidden="true">/</span>
                                    <span aria-current="page">{collection.name}</span>
                                </nav>
                            </div>

                            <div className="Collection-Hero-Grid">
                                <div className="Collection-Poster">
                                    {
                                        posterUrl ? (
                                            <img
                                                src={posterUrl}
                                                alt={`${collection.name} poster`}
                                                onError={() => setPosterFailed(true)}
                                            />
                                        ) : (
                                            <span className="Collection-Poster-Fallback">
                                                <FilmIcon />
                                                <span>{collection.name}</span>
                                            </span>
                                        )
                                    }
                                </div>

                                <div className="Collection-Info">
                                    <span className="Collection-Eyebrow">
                                        <FilmIcon />
                                        TMDB collection
                                    </span>

                                    <h1>{collection.name}</h1>

                                    <div className="Collection-Meta">
                                        <span className="Collection-Meta-Item">
                                            <FilmIcon />
                                            {movieCount} {movieCount === 1 ? "film" : "films"}
                                        </span>

                                        {
                                            yearRange && (
                                                <span className="Collection-Meta-Item">
                                                    <CalendarIcon />
                                                    {yearRange}
                                                </span>
                                            )
                                        }
                                    </div>

                                    <p className="Collection-Overview">
                                        {
                                            overview
                                                || "TMDB has not added an overview for this collection yet."
                                        }
                                    </p>

                                    <div className="Collection-Hero-Actions">
                                        <button
                                            type="button"
                                            className="Button Button--primary"
                                            onClick={() => {
                                                document
                                                    .getElementById("collection-films")
                                                    ?.scrollIntoView({ behavior: "smooth", block: "start" })
                                            }}
                                        >
                                            Browse the collection
                                        </button>

                                        <a
                                            href={collectionTmdbUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="Button Button--secondary"
                                        >
                                            View on TMDB
                                            <ExternalLinkIcon />
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </header>

                    <section
                        id="collection-films"
                        className="Collection-Films"
                        aria-labelledby="collection-films-heading"
                    >
                        <div className="Collection-Container">
                            <div className="Collection-Films-Header">
                                <div className="Collection-Films-Copy">
                                    <span className="Eyebrow">The complete saga</span>

                                    <h2
                                        id="collection-films-heading"
                                        className="Collection-Films-Title"
                                    >
                                        Movies in this collection
                                    </h2>

                                    <p className="Collection-Films-Subtitle">
                                        Every film in this collection, fetched live
                                        from TMDB — the complete saga in one place.
                                    </p>
                                </div>

                                {
                                    parts.length > 1 && (
                                        <label className="Collection-Sort">
                                            <span className="Collection-Sort-Label">
                                                Sort by
                                            </span>

                                            <select
                                                className="Select Collection-Sort-Select"
                                                value={sortBy}
                                                onChange={(event) => setSortBy(event.target.value)}
                                            >
                                                {
                                                    COLLECTION_SORT_OPTIONS.map((option) => (
                                                        <option key={option.value} value={option.value}>
                                                            {option.label}
                                                        </option>
                                                    ))
                                                }
                                            </select>
                                        </label>
                                    )
                                }
                            </div>

                            {
                                movies.length > 0 ? (
                                    <div className="Movie-Grid Collection-Movie-Grid">
                                        {
                                            movies.map((movie) => (
                                                <MovieCard
                                                    key={movie.id}
                                                    movie={movie}
                                                    showOverview
                                                />
                                            ))
                                        }
                                    </div>
                                ) : (
                                    <div className="State-Card Collection-Empty">
                                        <span className="State-Icon">
                                            <FilmIcon />
                                        </span>

                                        <h3>No movies in this collection yet</h3>

                                        <p>
                                            TMDB has not listed any films for this
                                            collection. Check back later or explore the
                                            wider catalogue.
                                        </p>

                                        <Link to="/movies" className="Button Button--secondary">
                                            Browse movies
                                        </Link>
                                    </div>
                                )
                            }
                        </div>
                    </section>
                </article>
            </main>

            <SiteFooter />
        </div>
    )
}

function CollectionDetails() {
    const { collectionId } = useParams()

    return (
        <CollectionDetailsView
            key={collectionId}
            collectionId={collectionId}
        />
    )
}

export default CollectionDetails
