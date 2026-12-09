import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import api from "../api/axios.js"
import { fetchTvGenres } from "../api/tvMetadata.js"
import Navbar from "../components/Navbar.jsx"
import Pagination from "../components/Pagination.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import TvShowGrid from "../components/TvShowGrid.jsx"
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    FilmIcon,
    SparkleIcon,
    TvIcon
} from "../components/Icons.jsx"
import {
    DEFAULT_TV_LIST_KEY,
    TV_LISTS,
    TV_LIST_TABS
} from "../constants/tvLists.js"
import "../styles/MovieListing.css"
import "../styles/TvListing.css"

const parsePageParam = (value) => {
    const page = Number.parseInt(value, 10)

    if (!Number.isFinite(page) || page < 1) return 1

    return Math.min(page, 500)
}

function TvListing() {
    const { listKey, genreId } = useParams()
    const [searchParams, setSearchParams] = useSearchParams()

    const isGenrePage = Boolean(genreId)
    const list = isGenrePage
        ? null
        : TV_LISTS[listKey] || TV_LISTS[DEFAULT_TV_LIST_KEY]

    const page = parsePageParam(searchParams.get("page"))

    const [genres, setGenres] = useState([])
    const [data, setData] = useState(null)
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
    }, [listKey, isGenrePage])

    useEffect(() => {
        let cancelled = false

        fetchTvGenres()
            .then((result) => {
                if (!cancelled) setGenres(result)
            })
            .catch(() => {
                // Genre labels are optional on category pages.
            })

        return () => {
            cancelled = true
        }
    }, [])

    useEffect(() => {
        let cancelled = false
        const controller = new AbortController()

        const fetchShows = async () => {
            setLoading(true)
            setError("")
            setData(null)

            try {
                const response = isGenrePage
                    ? await api.get(`/tv/genre/${genreId}`, {
                        params: { page },
                        signal: controller.signal
                    })
                    : await api.get("/tv", {
                        params: { category: list.category, page },
                        signal: controller.signal
                    })

                if (!cancelled) {
                    setData(response.data.data)
                }
            } catch (err) {
                if (cancelled) return

                if (err.code === "ERR_CANCELED" || err.name === "CanceledError") {
                    return
                }

                setError(
                    err.response?.data?.message
                    || "Unable to load this TV list right now."
                )
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        fetchShows()

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [genreId, isGenrePage, list?.category, page, reloadToken])

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "smooth" })
    }, [genreId, listKey, page])

    const changePage = (nextPage) => {
        const nextParams = new URLSearchParams(searchParams)

        if (nextPage <= 1) {
            nextParams.delete("page")
        } else {
            nextParams.set("page", String(nextPage))
        }

        setSearchParams(nextParams)
        window.scrollTo({ top: 0, behavior: "smooth" })
    }

    const activeGenre = useMemo(() => (
        genres.find((genre) => String(genre.id) === String(genreId))
    ), [genreId, genres])

    const title = isGenrePage
        ? (activeGenre ? `Highest Rated ${activeGenre.name} TV Shows` : "Highest Rated TV by Genre")
        : list.title

    const description = isGenrePage
        ? (
            activeGenre
                ? `The best-reviewed ${activeGenre.name.toLowerCase()} series on TMDB, ranked by user rating.`
                : "Explore the best-reviewed series in each TV genre, ranked by TMDB user scores."
        )
        : list.description

    const shows = data?.results || []
    const totalPages = Math.min(data?.totalPages || 0, 500)
    const totalResults = data?.totalResults || 0
    const currentPage = data?.page || page

    const renderSkeleton = () => (
        <div className="Listing-Skeleton-Grid" aria-hidden="true">
            {
                Array.from({ length: 12 }).map((_, index) => (
                    <div className="Listing-Skeleton-Card" key={index}>
                        <div className="Skeleton-Block Listing-Skeleton-Poster" />
                        <div className="Listing-Skeleton-Info">
                            <div className="Skeleton-Block Listing-Skeleton-Line" />
                            <div className="Skeleton-Block Listing-Skeleton-Line Listing-Skeleton-Line--Short" />
                        </div>
                    </div>
                ))
            }
        </div>
    )

    return (
        <div className="MovieListing TvListing">
            <Navbar />

            <main id="main-content" className="Listing-Main">
                <header className="Listing-Header">
                    <div className="Listing-Header-Glow" aria-hidden="true" />

                    <Link to="/tv" className="Listing-Back">
                        <ArrowLeftIcon />
                        Back to TV
                    </Link>

                    <div className="Listing-Header-Top">
                        <div className="Listing-Header-Copy">
                            <span className="Listing-Eyebrow">
                                <TvIcon />
                                {isGenrePage ? "TV genre ranking" : list.eyebrow}
                            </span>

                            <h1>{title}</h1>
                            <p className="Listing-Description">{description}</p>

                            <Link to="/tv/genres" className="Listing-Genre-Link">
                                Browse highest rated TV by genre
                                <ArrowRightIcon />
                            </Link>
                        </div>

                        <div className="Listing-Header-Aside" aria-hidden="true">
                            <span className="Listing-Header-Aside-Icon">
                                <TvIcon />
                            </span>
                            <span className="Listing-Header-Aside-Label">
                                The CineScope TV catalogue
                            </span>
                            <strong>Series discovery, powered by TMDB</strong>
                        </div>
                    </div>

                    {
                        (isGenrePage || list.ranked) && (
                            <p className="Listing-Disclaimer">
                                <strong>TMDB-based ranking.</strong> These positions are
                                calculated from TMDB user ratings and vote counts. They are
                                not an IMDb ranking.
                            </p>
                        )
                    }

                    <nav ref={tabsRef} className="Listing-Tabs" aria-label="TV lists">
                        {
                            TV_LIST_TABS.map((tab) => (
                                <Link
                                    to={tab.path}
                                    key={tab.key}
                                    className={
                                        !isGenrePage && list.category === tab.category
                                            ? "is-active"
                                            : ""
                                    }
                                    aria-current={
                                        !isGenrePage && list.category === tab.category
                                            ? "page"
                                            : undefined
                                    }
                                >
                                    {tab.tabLabel}
                                </Link>
                            ))}

                        <Link
                            to="/tv/genres"
                            className={isGenrePage ? "is-active" : ""}
                            aria-current={isGenrePage ? "page" : undefined}
                        >
                            Genres
                        </Link>
                    </nav>
                </header>

                <section className="Listing-Results" aria-live="polite" aria-busy={loading}>
                    <div className="Listing-Toolbar">
                        <p>
                            {
                                loading
                                    ? "Loading TV shows…"
                                    : error
                                        ? "Unable to load TV shows"
                                        : `${totalResults.toLocaleString()} TV shows`
                            }
                            {
                                !loading && !error && totalPages > 0 && (
                                    <span>
                                        {" "}· Page {currentPage} of {totalPages}
                                    </span>
                                )
                            }
                        </p>

                        <span className="Listing-Active-Filters TvListing-Media-Link">
                            <Link to="/movies">
                                <FilmIcon />
                                Movies
                            </Link>
                        </span>
                    </div>

                    {
                        loading ? (
                            renderSkeleton()
                        ) : error ? (
                            <div className="State-Card State-Card--error Listing-State">
                                <span className="State-Icon">
                                    <TvIcon />
                                </span>
                                <h2>Couldn&apos;t load this list</h2>
                                <p>{error}</p>
                                <button
                                    type="button"
                                    className="Button Button--primary"
                                    onClick={() => setReloadToken((current) => current + 1)}
                                >
                                    Try again
                                </button>
                            </div>
                        ) : shows.length === 0 ? (
                            <div className="State-Card Listing-State">
                                <span className="State-Icon">
                                    <SparkleIcon />
                                </span>
                                <h2>No TV shows found</h2>
                                <p>
                                    TMDB did not return any series for this collection.
                                    Try another list or check back later.
                                </p>
                            </div>
                        ) : (
                            <TvShowGrid shows={shows} />
                        )
                    }

                    {
                        !loading && !error && totalPages > 1 && (
                            <Pagination
                                page={currentPage}
                                totalPages={totalPages}
                                onChange={changePage}
                                ariaLabel="TV result pages"
                            />
                        )
                    }
                </section>
            </main>

            <SiteFooter />
        </div>
    )
}

export default TvListing
