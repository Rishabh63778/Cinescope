import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import api from "../api/axios.js"
import { fetchGenres, fetchLanguages } from "../api/movieMetadata.js"
import MovieCard from "../components/MovieCard.jsx"
import MovieFilters from "../components/MovieFilters.jsx"
import MovieRankingRow from "../components/MovieRankingRow.jsx"
import Navbar from "../components/Navbar.jsx"
import Pagination from "../components/Pagination.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    FilmIcon,
    SparkleIcon
} from "../components/Icons.jsx"
import {
    DEFAULT_LIST_KEY,
    EMPTY_FILTERS,
    FILTER_KEYS,
    MOVIE_LISTS,
    MOVIE_LIST_TABS,
    TMDB_PAGE_SIZE
} from "../constants/movieLists.js"
import "../styles/MovieListing.css"

const GENRE_LIST = {
    category: "top_rated",
    title: "Highest Rated Movies by Genre",
    eyebrow: "Genre ranking",
    description: "Explore the best-reviewed movies in each genre, ranked by TMDB user scores.",
    ranked: true,
    defaultSort: "rating"
}

const parsePageParam = (value) => {
    const page = Number.parseInt(value, 10)

    if (!Number.isFinite(page) || page < 1) return 1

    return Math.min(page, 500)
}

function MovieListing() {
    const { listKey, genreId } = useParams()
    const [searchParams, setSearchParams] = useSearchParams()

    const isGenrePage = Boolean(genreId)
    const list = isGenrePage
        ? GENRE_LIST
        : MOVIE_LISTS[listKey] || MOVIE_LISTS[DEFAULT_LIST_KEY]

    const page = parsePageParam(searchParams.get("page"))
    const filters = useMemo(() => ({
        genre: isGenrePage ? "" : searchParams.get("genre") || "",
        year: searchParams.get("year") || "",
        minRating: searchParams.get("minRating") || "",
        language: searchParams.get("language") || "",
        sortBy: searchParams.get("sortBy") || ""
    }), [isGenrePage, searchParams])

    const [genres, setGenres] = useState([])
    const [languages, setLanguages] = useState([])
    const [data, setData] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [reloadToken, setReloadToken] = useState(0)

    const activeSort = filters.sortBy || (isGenrePage ? "rating" : "")
    const showRanking = isGenrePage || list.ranked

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
    }, [list.category, isGenrePage])

    useEffect(() => {
        let cancelled = false

        const loadMetadata = async () => {
            const [genreResult, languageResult] = await Promise.allSettled([
                fetchGenres(),
                fetchLanguages()
            ])

            if (cancelled) return

            if (genreResult.status === "fulfilled") {
                setGenres(genreResult.value)
            }

            if (languageResult.status === "fulfilled") {
                setLanguages(languageResult.value)
            }
        }

        loadMetadata()

        return () => {
            cancelled = true
        }
    }, [])

    useEffect(() => {
        let cancelled = false
        const controller = new AbortController()

        const fetchMovies = async () => {
            setLoading(true)
            setError("")
            setData(null)

            const params = {
                category: isGenrePage ? GENRE_LIST.category : list.category,
                page
            }

            if (isGenrePage) {
                params.genre = genreId
            } else if (filters.genre) {
                params.genre = filters.genre
            }

            if (filters.year) params.year = filters.year
            if (filters.minRating) params.minRating = filters.minRating
            if (filters.language) params.language = filters.language
            if (activeSort) params.sortBy = activeSort

            try {
                const response = await api.get("/movies", {
                    params,
                    signal: controller.signal
                })

                if (cancelled) return

                setData(response.data.data)
            } catch (err) {
                if (cancelled) return

                if (err.code === "ERR_CANCELED" || err.name === "CanceledError") {
                    return
                }

                setError(
                    err.response?.data?.message
                    || "Unable to load this movie list right now."
                )
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        fetchMovies()

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [
        activeSort,
        filters.genre,
        filters.language,
        filters.minRating,
        filters.year,
        genreId,
        isGenrePage,
        list.category,
        page,
        reloadToken
    ])

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "smooth" })
    }, [genreId, listKey, page])

    const applyFilters = useCallback((nextFilters) => {
        const nextParams = new URLSearchParams(searchParams)

        FILTER_KEYS.forEach((key) => {
            const value = nextFilters[key]

            if (value) {
                nextParams.set(key, value)
            } else {
                nextParams.delete(key)
            }
        })

        nextParams.delete("page")
        setSearchParams(nextParams)
    }, [searchParams, setSearchParams])

    const resetFilters = useCallback(() => {
        applyFilters(EMPTY_FILTERS)
    }, [applyFilters])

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

    const activeGenreId = isGenrePage ? genreId : filters.genre
    const activeGenre = genres.find(
        (genre) => String(genre.id) === String(activeGenreId)
    )

    const title = isGenrePage
        ? (activeGenre ? `Highest Rated ${activeGenre.name} Movies` : GENRE_LIST.title)
        : list.title

    const description = isGenrePage
        ? (
            activeGenre
                ? `The best-reviewed ${activeGenre.name.toLowerCase()} movies on TMDB, ranked by user rating.`
                : GENRE_LIST.description
        )
        : list.description

    const movies = data?.results || []
    const totalPages = Math.min(data?.totalPages || 0, 500)
    const totalResults = data?.totalResults || 0
    const currentPage = data?.page || page
    const rankStart = (currentPage - 1) * TMDB_PAGE_SIZE

    const activeFilterCount = [
        !isGenrePage && filters.genre,
        filters.year,
        filters.minRating,
        filters.language,
        filters.sortBy
    ].filter(Boolean).length

    const defaultSortLabel = (isGenrePage || list.defaultSort === "rating")
        ? "TMDB rating"
        : "Popularity"

    const renderSkeleton = () => {
        if (showRanking) {
            return (
                <div className="Ranking-List Ranking-List--Skeleton" aria-hidden="true">
                    {
                        Array.from({ length: 8 }).map((_, index) => (
                            <div className="Ranking-Row Ranking-Row--Skeleton" key={index}>
                                <div className="Skeleton-Block Ranking-Skeleton-Rank" />
                                <div className="Skeleton-Block Ranking-Skeleton-Poster" />
                                <div className="Ranking-Skeleton-Info">
                                    <div className="Skeleton-Block Ranking-Skeleton-Title" />
                                    <div className="Skeleton-Block Ranking-Skeleton-Line" />
                                    <div className="Skeleton-Block Ranking-Skeleton-Line Ranking-Skeleton-Line--Short" />
                                </div>
                                <div className="Skeleton-Block Ranking-Skeleton-Score" />
                            </div>
                        ))
                    }
                </div>
            )
        }

        return (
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
    }

    return (
        <div className="MovieListing">
            <Navbar />

            <main id="main-content" className="Listing-Main">
                <header className="Listing-Header">
                    <div className="Listing-Header-Glow" aria-hidden="true" />

                    <Link to="/home" className="Listing-Back">
                        <ArrowLeftIcon />
                        Back to home
                    </Link>

                    <div className="Listing-Header-Top">
                        <div className="Listing-Header-Copy">
                            <span className="Listing-Eyebrow">
                                <SparkleIcon />
                                {isGenrePage ? GENRE_LIST.eyebrow : list.eyebrow}
                            </span>

                            <h1>{title}</h1>
                            <p className="Listing-Description">{description}</p>

                            <Link to="/genres" className="Listing-Genre-Link">
                                Browse highest rated by genre
                                <ArrowRightIcon />
                            </Link>
                        </div>

                        <div className="Listing-Header-Aside" aria-hidden="true">
                            <span className="Listing-Header-Aside-Icon">
                                <FilmIcon />
                            </span>
                            <span className="Listing-Header-Aside-Label">
                                The CineScope catalogue
                            </span>
                            <strong>Curated discovery, powered by TMDB</strong>
                        </div>
                    </div>

                    {
                        showRanking && (
                            <p className="Listing-Disclaimer">
                                <strong>TMDB-based ranking.</strong> These positions are
                                calculated from TMDB user ratings and vote counts. They are
                                not IMDb&apos;s Top 250 or an IMDb ranking.
                            </p>
                        )
                    }

                    <nav ref={tabsRef} className="Listing-Tabs" aria-label="Movie lists">
                        {
                            MOVIE_LIST_TABS.map((tab) => (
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
                        </nav>
                </header>

                <MovieFilters
                    key={[
                        filters.genre,
                        filters.year,
                        filters.minRating,
                        filters.language,
                        filters.sortBy
                    ].join("|")}
                    genres={genres}
                    languages={languages}
                    values={filters}
                    isGenrePage={isGenrePage}
                    defaultSortLabel={defaultSortLabel}
                    onApply={applyFilters}
                    onReset={resetFilters}
                    disabled={loading}
                />

                <section className="Listing-Results" aria-live="polite" aria-busy={loading}>
                    <div className="Listing-Toolbar">
                        <p>
                            {
                                loading
                                    ? "Loading movies…"
                                    : error
                                        ? "Unable to load movies"
                                        : `${totalResults.toLocaleString()} movies`
                            }
                            {
                                !loading && !error && totalPages > 0 && (
                                    <span>
                                        {" "}· Page {currentPage} of {totalPages}
                                    </span>
                                )
                            }
                        </p>

                        {
                            activeFilterCount > 0 && (
                                <span className="Listing-Active-Filters">
                                    {activeFilterCount} active {activeFilterCount === 1 ? "filter" : "filters"}
                                </span>
                            )
                        }
                    </div>

                    {
                        loading ? (
                            renderSkeleton()
                        ) : error ? (
                            <div className="State-Card State-Card--error Listing-State">
                                <span className="State-Icon">
                                    <FilmIcon />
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
                        ) : movies.length === 0 ? (
                            <div className="State-Card Listing-State">
                                <span className="State-Icon">
                                    <FilmIcon />
                                </span>
                                <h2>No movies found</h2>
                                <p>
                                    No movies match the current filters. Try widening
                                    your selection.
                                </p>
                                {
                                    activeFilterCount > 0 && (
                                        <button
                                            type="button"
                                            className="Button Button--secondary"
                                            onClick={resetFilters}
                                        >
                                            Clear filters
                                        </button>
                                    )
                                }
                            </div>
                        ) : showRanking ? (
                            <div className="Ranking-List">
                                {
                                    movies.map((movie, index) => (
                                        <MovieRankingRow
                                            key={movie.id}
                                            movie={movie}
                                            rank={rankStart + index + 1}
                                        />
                                    ))
                                }
                            </div>
                        ) : (
                            <div className="Movie-Grid">
                                {
                                    movies.map((movie) => (
                                        <MovieCard key={movie.id} movie={movie} />
                                    ))
                                }
                            </div>
                        )
                    }

                    {
                        !loading && !error && totalPages > 1 && (
                            <Pagination
                                page={currentPage}
                                totalPages={totalPages}
                                onChange={changePage}
                            />
                        )
                    }
                </section>
            </main>

            <SiteFooter />
        </div>
    )
}

export default MovieListing
