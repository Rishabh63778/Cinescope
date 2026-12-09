import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import api from "../api/axios.js"
import MovieCard from "../components/MovieCard.jsx"
import Navbar from "../components/Navbar.jsx"
import Pagination from "../components/Pagination.jsx"
import PersonCard from "../components/PersonCard.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import TvCard from "../components/TvCard.jsx"
import {
    CloseIcon,
    FilmIcon,
    SearchIcon,
    SparkleIcon,
    TvIcon,
    UserIcon
} from "../components/Icons.jsx"
import "../styles/Search.css"

const MIN_QUERY_LENGTH = 2
const SEARCH_DEBOUNCE_MS = 450

const TABS = [
    { key: "all", label: "All results" },
    { key: "movies", label: "Movies" },
    { key: "tv", label: "TV shows" },
    { key: "people", label: "People" }
]

const parsePage = (value) => {
    const page = Number.parseInt(value, 10)

    return Number.isFinite(page) && page > 0 ? Math.min(page, 500) : 1
}

function SearchSkeleton({ count = 8 }) {
    return (
        <div className="Search-Skeleton-Grid" aria-hidden="true">
            {
                Array.from({ length: count }).map((_, index) => (
                    <div className="Search-Skeleton-Card" key={index}>
                        <div className="Skeleton-Block Search-Skeleton-Poster" />

                        <div className="Search-Skeleton-Info">
                            <div className="Skeleton-Block Search-Skeleton-Line" />
                            <div className="Skeleton-Block Search-Skeleton-Line Search-Skeleton-Line--Short" />
                        </div>
                    </div>
                ))
            }
        </div>
    )
}

function SearchResults({ query, page, onRetry, onPageChange, onClear }) {
    const [data, setData] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [activeTab, setActiveTab] = useState("all")
    const tabsRef = useRef(null)

    useEffect(() => {
        const tabs = tabsRef.current
        const activeTabElement = tabs?.querySelector(".is-active")

        if (!tabs || !activeTabElement) return

        const tabsRect = tabs.getBoundingClientRect()
        const activeRect = activeTabElement.getBoundingClientRect()

        tabs.scrollLeft = Math.max(
            0,
            tabs.scrollLeft
                + (activeRect.left - tabsRect.left)
                - (tabs.clientWidth - activeRect.width) / 2
        )
    }, [activeTab])

    useEffect(() => {
        let cancelled = false
        const controller = new AbortController()

        // Debounce typing while keeping the initial request state mounted.
        const timer = window.setTimeout(async () => {
            try {
                const response = await api.get("/search/multi", {
                    params: { query, page },
                    signal: controller.signal
                })

                if (!cancelled) {
                    setData(response.data?.data || null)
                }
            } catch (requestError) {
                if (cancelled) return

                if (
                    requestError.code === "ERR_CANCELED"
                    || requestError.name === "CanceledError"
                ) {
                    return
                }

                setError(
                    requestError.response?.data?.message
                    || "Unable to search the catalogue right now."
                )
            } finally {
                if (!cancelled) {
                    setLoading(false)
                }
            }
        }, SEARCH_DEBOUNCE_MS)

        return () => {
            cancelled = true
            window.clearTimeout(timer)
            controller.abort()
        }
    }, [page, query])

    const counts = data?.counts || {
        movies: 0,
        tv: 0,
        people: 0,
        total: 0
    }

    const totalResults = data?.totalResults || 0
    const totalPages = data?.totalPages || 0

    const visibleGroups = useMemo(() => {
        if (!data) return []

        if (activeTab === "movies") {
            return [{ key: "movies", title: "Movies", items: data.movies, card: MovieCard }]
        }

        if (activeTab === "tv") {
            return [{ key: "tv", title: "TV shows", items: data.tv, card: TvCard }]
        }

        if (activeTab === "people") {
            return [{ key: "people", title: "People", items: data.people, card: PersonCard }]
        }

        return [
            { key: "movies", title: "Movies", items: data.movies, card: MovieCard },
            { key: "tv", title: "TV shows", items: data.tv, card: TvCard },
            { key: "people", title: "People", items: data.people, card: PersonCard }
        ].filter((group) => group.items?.length > 0)
    }, [activeTab, data])

    const tabCounts = {
        all: counts.total,
        movies: counts.movies,
        tv: counts.tv,
        people: counts.people
    }

    const nothingFound = !loading && !error && data && counts.total === 0

    if (loading) {
        return (
            <>
                <div className="Search-Status" role="status">
                    <SearchIcon />
                    Searching for “{query}”…
                </div>

                <SearchSkeleton />
            </>
        )
    }

    if (error) {
        return (
            <div className="State-Card State-Card--error">
                <span className="State-Icon">
                    <SearchIcon />
                </span>
                <h2>The search didn&apos;t come back</h2>
                <p>{error}</p>
                <button
                    type="button"
                    className="Button Button--primary"
                    onClick={onRetry}
                >
                    Try again
                </button>
            </div>
        )
    }

    if (nothingFound) {
        return (
            <div className="State-Card">
                <span className="State-Icon">
                    <SearchIcon />
                </span>
                <h2>No matches for “{query}”</h2>
                <p>
                    Check the spelling, try a shorter phrase, or search
                    for a person instead of a title.
                </p>
                <button
                    type="button"
                    className="Button Button--primary"
                    onClick={onClear}
                >
                    Clear search
                </button>
            </div>
        )
    }

    if (!data) return null

    return (
        <>
            <div className="Search-Results-Header">
                <div>
                    <h2>
                        Results for <span>“{query}”</span>
                    </h2>
                    <p>
                        {totalResults.toLocaleString()} {totalResults === 1 ? "match" : "matches"}
                        {
                            totalPages > 1 && (
                                <span> · Page {data.page} of {totalPages}</span>
                            )
                        }
                    </p>
                </div>

                <span className="Badge Badge--accent">
                    Powered by TMDB
                </span>
            </div>

            <div ref={tabsRef} className="Search-Tabs" role="tablist" aria-label="Filter search results">
                {
                    TABS.map((tab) => (
                        <button
                            key={tab.key}
                            type="button"
                            role="tab"
                            aria-selected={activeTab === tab.key}
                            className={`Search-Tab${activeTab === tab.key ? " is-active" : ""}`}
                            onClick={() => setActiveTab(tab.key)}
                        >
                            {tab.label}
                            <span>{tabCounts[tab.key] || 0}</span>
                        </button>
                    ))
                }
            </div>

            {
                visibleGroups.length > 0 ? (
                    <div className="Search-Groups">
                        {
                            visibleGroups.map((group) => {
                                const Card = group.card

                                return (
                                    <section className="Search-Group" key={group.key}>
                                        <div className="Search-Group-Header">
                                            <h3>
                                                {
                                                    group.key === "tv" && <TvIcon />
                                                }
                                                {
                                                    group.key === "people" && <UserIcon />
                                                }
                                                {
                                                    group.key === "movies" && <FilmIcon />
                                                }
                                                {group.title}
                                            </h3>
                                            <span>{group.items.length} on this page</span>
                                        </div>

                                        <div className="Movie-Grid">
                                            {
                                                group.items.map((item) => (
                                                    <Card
                                                        key={item.id}
                                                        {...(group.key === "tv"
                                                            ? { show: item }
                                                            : group.key === "people"
                                                                ? { person: item }
                                                                : { movie: item })}
                                                    />
                                                ))
                                            }
                                        </div>
                                    </section>
                                )
                            })
                        }
                    </div>
                ) : (
                    <div className="Search-Tab-Empty">
                        <p>
                            No {activeTab === "tv" ? "TV shows" : activeTab}
                            {" "}appear on this page of results.
                        </p>

                        <button
                            type="button"
                            className="Button Button--ghost Button--sm"
                            onClick={() => setActiveTab("all")}
                        >
                            Show all results
                        </button>
                    </div>
                )
            }

            <Pagination
                page={data.page}
                totalPages={totalPages}
                onChange={onPageChange}
                ariaLabel="Search result pages"
            />
        </>
    )
}

function Search() {
    const [searchParams, setSearchParams] = useSearchParams()
    const inputRef = useRef(null)

    const rawQuery = searchParams.get("q") || ""
    const query = rawQuery.trim()
    const page = parsePage(searchParams.get("page"))

    const [reloadToken, setReloadToken] = useState(0)

    const handleChange = (event) => {
        const nextValue = event.target.value
        const nextParams = new URLSearchParams(searchParams)

        if (nextValue) {
            nextParams.set("q", nextValue)
        } else {
            nextParams.delete("q")
        }

        nextParams.delete("page")
        setSearchParams(nextParams, { replace: true })
    }

    const handleSubmit = (event) => {
        event.preventDefault()

        const nextParams = new URLSearchParams(searchParams)

        if (query) {
            nextParams.set("q", query)
        } else {
            nextParams.delete("q")
        }

        nextParams.delete("page")
        setSearchParams(nextParams)
    }

    const handleClear = () => {
        setSearchParams(new URLSearchParams(), { replace: true })
        inputRef.current?.focus()
    }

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

    const showPrompt = !query || query.length < MIN_QUERY_LENGTH

    return (
        <div className="Search-Page">
            <Navbar />

            <main id="main-content">
                <header className="Search-Header">
                    <div className="Search-Header-Inner Container">
                        <span className="Eyebrow">Search CineScope</span>

                        <h1 className="Search-Title">
                            Find your next frame.
                        </h1>

                        <p className="Search-Intro">
                            Search across films, television and the people who bring
                            them to life. Every result opens inside CineScope.
                        </p>

                        <form className="Search-Form" role="search" onSubmit={handleSubmit}>
                            <label className="Sr-Only" htmlFor="search-page-input">
                                Search movies, TV shows, actors and directors
                            </label>

                            <SearchIcon className="Search-Form-Icon" />

                            <input
                                id="search-page-input"
                                ref={inputRef}
                                type="search"
                                value={rawQuery}
                                onChange={handleChange}
                                placeholder="Search a film, series, actor or director…"
                                autoComplete="off"
                                spellCheck="false"
                                autoFocus
                            />

                            {
                                rawQuery && (
                                    <button
                                        type="button"
                                        className="Search-Form-Clear"
                                        onClick={handleClear}
                                        aria-label="Clear search"
                                    >
                                        <CloseIcon />
                                    </button>
                                )
                            }

                            <button type="submit" className="Button Button--primary Search-Form-Submit">
                                Search
                            </button>
                        </form>

                        <p className="Search-Hint">
                            Try a title, a franchise or a name. Results update as you type.
                        </p>
                    </div>
                </header>

                <section className="Search-Body Container" aria-live="polite">
                    {
                        showPrompt ? (
                            <div className="Search-Prompt">
                                <span className="Search-Prompt-Icon">
                                    <SparkleIcon />
                                </span>

                                <h2>
                                    {query
                                        ? "Keep typing to search."
                                        : "What are you in the mood for?"}
                                </h2>

                                <p>
                                    Enter at least {MIN_QUERY_LENGTH} characters to search
                                    movies, TV shows and people. Or start with a curated
                                    collection.
                                </p>

                                <div className="Search-Prompt-Actions">
                                    <Link to="/movies" className="Button Button--primary">
                                        <FilmIcon />
                                        Browse movies
                                    </Link>

                                    <Link to="/tv" className="Button Button--secondary">
                                        <TvIcon />
                                        Browse TV
                                    </Link>

                                    <Link to="/genres" className="Button Button--ghost">
                                        Explore genres
                                    </Link>
                                </div>
                            </div>
                        ) : (
                            <SearchResults
                                key={`${query}|${page}|${reloadToken}`}
                                query={query}
                                page={page}
                                onRetry={() => setReloadToken((current) => current + 1)}
                                onPageChange={changePage}
                                onClear={handleClear}
                            />
                        )
                    }
                </section>
            </main>

            <SiteFooter />
        </div>
    )
}

export default Search
