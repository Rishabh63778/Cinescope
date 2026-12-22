import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import {
    fetchDiaryEntries,
    fetchDiaryStats,
    fetchMonthlyStats,
    fetchYearlyStats
} from "../api/diary.js"
import DiaryEntryRow from "../components/DiaryEntryRow.jsx"
import DiaryPoster from "../components/DiaryPoster.jsx"
import MonthlyActivityChart from "../components/MonthlyActivityChart.jsx"
import Navbar from "../components/Navbar.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    BarChartIcon,
    BookOpenIcon,
    CalendarIcon,
    FilmIcon,
    RewatchIcon,
    SearchIcon,
    TvIcon,
    UserIcon
} from "../components/Icons.jsx"
import { useDiary } from "../context/useDiary.js"
import { getMediaTypeLabel, getWatchBadgeLabel } from "../utils/diaryEntries.js"
import { formatWatchedDateLocal, toWatchedDateInput } from "../utils/diaryDates.js"
import "../styles/Diary.css"

const PAGE_SIZE = 20

const FILTERS = [
    { key: "all", label: "All" },
    { key: "movie", label: "Movies" },
    { key: "tv", label: "TV shows" }
]

const SORTS = [
    { key: "newest", label: "Newest first" },
    { key: "oldest", label: "Oldest first" }
]

const EMPTY_PAGINATION = {
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
    hasMore: false
}

const isCanceledError = (error) => (
    error?.code === "ERR_CANCELED" || error?.name === "CanceledError"
)

const getErrorMessage = (error, fallback) => (
    error?.response?.data?.message || fallback
)

const normalizePagination = (pagination, fallbackPage = 1) => {
    const total = Number(pagination?.total) || 0
    const limit = Number(pagination?.limit) || PAGE_SIZE
    const page = Number(pagination?.page) || fallbackPage

    return {
        page,
        limit,
        total,
        totalPages: Number(pagination?.totalPages) || Math.ceil(total / limit),
        hasMore: Boolean(pagination?.hasMore)
    }
}

const collectYears = (...sources) => {
    const years = new Set()

    sources.forEach((source) => {
        const list = Array.isArray(source) ? source : [source]

        list.forEach((value) => {
            const year = Number(value)

            if (Number.isSafeInteger(year) && year >= 1900 && year <= 2100) {
                years.add(year)
            }
        })
    })

    return Array.from(years).sort((a, b) => b - a)
}

function ActorAvatar({ profileUrl }) {
    const [failed, setFailed] = useState(false)
    const showImage = Boolean(profileUrl) && !failed

    return (
        <span className="Diary-Actor-Avatar" aria-hidden="true">
            {
                showImage ? (
                    <img
                        src={profileUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onError={() => setFailed(true)}
                    />
                ) : (
                    <UserIcon />
                )
            }
        </span>
    )
}

function DiaryOverviewSkeleton() {
    return (
        <section className="Diary-Section" aria-label="Loading diary overview">
            <div className="Diary-Overview-Grid">
                <div className="Diary-Overview-Stats">
                    <div className="Skeleton-Block Diary-Skeleton-Eyebrow" />
                    <div className="Skeleton-Block Diary-Skeleton-Heading" />
                    <div className="Diary-Stat-Grid">
                        {
                            Array.from({ length: 5 }).map((_, index) => (
                                <div
                                    className="Skeleton-Block Diary-Skeleton-Stat"
                                    key={index}
                                />
                            ))
                        }
                    </div>
                </div>

                <aside className="Diary-Recent Diary-Recent--skeleton">
                    <div className="Skeleton-Block Diary-Skeleton-Subhead" />
                    {
                        Array.from({ length: 3 }).map((_, index) => (
                            <div className="Diary-Recent-Skeleton-Row" key={index}>
                                <div className="Skeleton-Block Diary-Recent-Skeleton-Poster" />
                                <div className="Diary-Recent-Skeleton-Lines">
                                    <div className="Skeleton-Block Diary-Recent-Skeleton-Title" />
                                    <div className="Skeleton-Block Diary-Recent-Skeleton-Meta" />
                                </div>
                            </div>
                        ))
                    }
                </aside>
            </div>
        </section>
    )
}

function MonthlyPanelSkeleton() {
    return (
        <div className="Diary-Chart-Skeleton" aria-label="Loading monthly statistics">
            <div className="Diary-Monthly-Summary">
                {
                    Array.from({ length: 4 }).map((_, index) => (
                        <div className="Skeleton-Block Diary-Skeleton-MonthlyTile" key={index} />
                    ))
                }
            </div>
            <div className="Skeleton-Block Diary-Chart-Skeleton-Bars" />
        </div>
    )
}

function YearlyPanelSkeleton() {
    return (
        <div className="Diary-Yearly-Skeleton" aria-label="Loading yearly statistics">
            <div className="Diary-Yearly-Tiles">
                {
                    Array.from({ length: 6 }).map((_, index) => (
                        <div className="Skeleton-Block Diary-Skeleton-YearTile" key={index} />
                    ))
                }
            </div>
            <div className="Diary-Yearly-Breakdown">
                <div className="Skeleton-Block Diary-Skeleton-BreakdownCol" />
                <div className="Skeleton-Block Diary-Skeleton-BreakdownCol" />
            </div>
        </div>
    )
}

function HistorySkeleton() {
    return (
        <div className="Diary-List-Skeleton" aria-label="Loading diary history">
            {
                Array.from({ length: 5 }).map((_, index) => (
                    <div className="Diary-Row-Skeleton" key={index}>
                        <div className="Skeleton-Block Diary-Row-Skeleton-Poster" />
                        <div className="Diary-Row-Skeleton-Lines">
                            <div className="Skeleton-Block Diary-Row-Skeleton-Title" />
                            <div className="Skeleton-Block Diary-Row-Skeleton-Meta" />
                        </div>
                    </div>
                ))
            }
        </div>
    )
}

function Diary() {
    const { refreshWatched } = useDiary()
    const currentYear = new Date().getFullYear()

    const [unauthorized, setUnauthorized] = useState(false)

    const [overview, setOverview] = useState(null)
    const [overviewLoading, setOverviewLoading] = useState(true)
    const [overviewError, setOverviewError] = useState("")

    const [filter, setFilter] = useState("all")
    const [sort, setSort] = useState("newest")
    const [entries, setEntries] = useState([])
    const [pagination, setPagination] = useState(EMPTY_PAGINATION)
    const [listLoading, setListLoading] = useState(true)
    const [listLoadingMore, setListLoadingMore] = useState(false)
    const [listError, setListError] = useState("")
    const [loadMoreError, setLoadMoreError] = useState("")
    const [listRetryToken, setListRetryToken] = useState(0)

    const [monthlyYear, setMonthlyYear] = useState(currentYear)
    const [monthlyStats, setMonthlyStats] = useState(null)
    const [monthlyLoading, setMonthlyLoading] = useState(true)
    const [monthlyError, setMonthlyError] = useState("")

    const [yearlyScope, setYearlyScope] = useState("all")
    const [yearlyStats, setYearlyStats] = useState(null)
    const [yearlyLoading, setYearlyLoading] = useState(true)
    const [yearlyError, setYearlyError] = useState("")

    const [statsVersion, setStatsVersion] = useState(0)

    const listRequestRef = useRef(0)

    const requestStatsRefresh = useCallback(() => {
        setOverviewLoading(true)
        setOverviewError("")
        setMonthlyLoading(true)
        setMonthlyError("")
        setYearlyLoading(true)
        setYearlyError("")
        setStatsVersion((current) => current + 1)
    }, [])

    const handleFilterChange = (nextFilter) => {
        if (nextFilter === filter) return

        setListLoading(true)
        setListError("")
        setLoadMoreError("")
        setListLoadingMore(false)
        setFilter(nextFilter)
    }

    const handleSortChange = (event) => {
        const nextSort = event.target.value

        if (nextSort === sort) return

        setListLoading(true)
        setListError("")
        setLoadMoreError("")
        setListLoadingMore(false)
        setSort(nextSort)
    }

    const handleListRetry = () => {
        setListLoading(true)
        setListError("")
        setLoadMoreError("")
        setListLoadingMore(false)
        setListRetryToken((current) => current + 1)
    }

    // Overall summary: totals and recent activity.
    useEffect(() => {
        let cancelled = false
        const controller = new AbortController()

        fetchDiaryStats({ signal: controller.signal })
            .then((response) => {
                if (cancelled) return

                const data = response.data?.data

                setOverview(data && typeof data === "object" ? data : null)
                setOverviewError("")
            })
            .catch((error) => {
                if (cancelled || isCanceledError(error)) return

                if (error.response?.status === 401) {
                    setUnauthorized(true)
                    return
                }

                setOverviewError(
                    getErrorMessage(error, "Unable to load your diary summary.")
                )
            })
            .finally(() => {
                if (!cancelled) setOverviewLoading(false)
            })

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [statsVersion])

    // Paginated history: resets to page 1 whenever the filter, sort or retry
    // token changes. "Load more" appends the next page separately.
    useEffect(() => {
        let cancelled = false
        const controller = new AbortController()
        const requestId = listRequestRef.current + 1

        listRequestRef.current = requestId

        fetchDiaryEntries({
            type: filter,
            sort,
            page: 1,
            limit: PAGE_SIZE,
            signal: controller.signal
        })
            .then((response) => {
                if (cancelled || listRequestRef.current !== requestId) return

                const data = response.data?.data

                setEntries(Array.isArray(data?.entries) ? data.entries : [])
                setPagination(normalizePagination(data?.pagination, 1))
                setListError("")
            })
            .catch((error) => {
                if (
                    cancelled
                    || isCanceledError(error)
                    || listRequestRef.current !== requestId
                ) {
                    return
                }

                if (error.response?.status === 401) {
                    setUnauthorized(true)
                    return
                }

                setEntries([])
                setPagination(EMPTY_PAGINATION)
                setListError(
                    getErrorMessage(error, "Unable to load your diary history.")
                )
            })
            .finally(() => {
                if (!cancelled && listRequestRef.current === requestId) {
                    setListLoading(false)
                }
            })

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [filter, sort, listRetryToken])

    // Monthly activity for the selected year.
    useEffect(() => {
        let cancelled = false
        const controller = new AbortController()

        fetchMonthlyStats(monthlyYear, { signal: controller.signal })
            .then((response) => {
                if (cancelled) return

                const data = response.data?.data

                setMonthlyStats(data && typeof data === "object" ? data : null)
                setMonthlyError("")
            })
            .catch((error) => {
                if (cancelled || isCanceledError(error)) return

                if (error.response?.status === 401) {
                    setUnauthorized(true)
                    return
                }

                setMonthlyError(
                    getErrorMessage(error, "Unable to load monthly statistics.")
                )
            })
            .finally(() => {
                if (!cancelled) setMonthlyLoading(false)
            })

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [monthlyYear, statsVersion])

    // Yearly or all-time statistics.
    useEffect(() => {
        let cancelled = false
        const controller = new AbortController()

        fetchYearlyStats(yearlyScope, { signal: controller.signal })
            .then((response) => {
                if (cancelled) return

                const data = response.data?.data

                setYearlyStats(data && typeof data === "object" ? data : null)
                setYearlyError("")
            })
            .catch((error) => {
                if (cancelled || isCanceledError(error)) return

                if (error.response?.status === 401) {
                    setUnauthorized(true)
                    return
                }

                setYearlyError(
                    getErrorMessage(error, "Unable to load yearly statistics.")
                )
            })
            .finally(() => {
                if (!cancelled) setYearlyLoading(false)
            })

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [yearlyScope, statsVersion])

    const handleLoadMore = async () => {
        if (listLoading || listLoadingMore || !pagination.hasMore) return

        const nextPage = (Number(pagination.page) || 1) + 1
        const requestId = listRequestRef.current

        setListLoadingMore(true)
        setLoadMoreError("")

        try {
            const response = await fetchDiaryEntries({
                type: filter,
                sort,
                page: nextPage,
                limit: PAGE_SIZE
            })

            if (listRequestRef.current !== requestId) return

            const data = response.data?.data
            const incoming = Array.isArray(data?.entries) ? data.entries : []

            setEntries((current) => {
                const seen = new Set(current.map((item) => item.id))

                return [
                    ...current,
                    ...incoming.filter((item) => item?.id && !seen.has(item.id))
                ]
            })
            setPagination(normalizePagination(data?.pagination, nextPage))
        } catch (error) {
            if (listRequestRef.current !== requestId) return

            if (error.response?.status === 401) {
                setUnauthorized(true)
                return
            }

            setLoadMoreError(
                getErrorMessage(
                    error,
                    "Unable to load more viewings. Please try again."
                )
            )
        } finally {
            if (listRequestRef.current === requestId) {
                setListLoadingMore(false)
            }
        }
    }

    // After editing or deleting a row, reload every page the user has already
    // expanded so watch numbers stay accurate, and refresh all statistics.
    const handleEntryChanged = useCallback(async () => {
        requestStatsRefresh()
        refreshWatched()

        const pagesToReload = Math.max(1, Number(pagination.page) || 1)
        const requestId = listRequestRef.current + 1

        listRequestRef.current = requestId
        setListLoadingMore(false)
        setLoadMoreError("")

        try {
            const responses = await Promise.all(
                Array.from({ length: pagesToReload }, (_, index) => (
                    fetchDiaryEntries({
                        type: filter,
                        sort,
                        page: index + 1,
                        limit: PAGE_SIZE
                    })
                ))
            )

            if (listRequestRef.current !== requestId) return

            const merged = []
            const seen = new Set()

            responses.forEach((response) => {
                const list = response.data?.data?.entries

                if (!Array.isArray(list)) return

                list.forEach((item) => {
                    if (item?.id && !seen.has(item.id)) {
                        seen.add(item.id)
                        merged.push(item)
                    }
                })
            })

            const lastPagination = normalizePagination(
                responses[responses.length - 1]?.data?.data?.pagination,
                pagesToReload
            )

            setEntries(merged)
            setPagination({
                ...lastPagination,
                page: Math.max(1, Math.ceil(merged.length / PAGE_SIZE) || 1),
                hasMore: merged.length < lastPagination.total
            })
            setListError("")
        } catch (error) {
            if (listRequestRef.current !== requestId) return

            if (error.response?.status === 401) {
                setUnauthorized(true)
                return
            }

            setListError(
                getErrorMessage(
                    error,
                    "Your change was saved, but the history could not be refreshed."
                )
            )
        } finally {
            if (listRequestRef.current === requestId) {
                setListLoading(false)
            }
        }
    }, [
        filter,
        sort,
        pagination.page,
        refreshWatched,
        requestStatsRefresh
    ])

    const hasAnyEntries = Number(overview?.totalEntries) > 0
    const recentEntries = Array.isArray(overview?.recentEntries)
        ? overview.recentEntries.slice(0, 5)
        : []

    const filterCounts = {
        all: Number(overview?.totalEntries) || 0,
        movie: Number(overview?.movieEntries) || 0,
        tv: Number(overview?.tvEntries) || 0
    }

    const monthlyYearOptions = useMemo(() => collectYears(
        monthlyStats?.availableYears,
        overview?.availableYears,
        monthlyYear,
        currentYear
    ), [
        monthlyStats?.availableYears,
        overview?.availableYears,
        monthlyYear,
        currentYear
    ])

    const yearlyYearOptions = useMemo(() => collectYears(
        yearlyStats?.availableYears,
        overview?.availableYears,
        yearlyScope !== "all" ? yearlyScope : null,
        currentYear
    ), [
        yearlyStats?.availableYears,
        overview?.availableYears,
        yearlyScope,
        currentYear
    ])

    const activeMonthlyStats = monthlyStats
        && Number(monthlyStats.year) === Number(monthlyYear)
        ? monthlyStats
        : null
    const activeYearlyStats = yearlyStats
        && String(yearlyStats.scope) === String(yearlyScope)
        ? yearlyStats
        : null

    const handleMonthlyYearChange = (event) => {
        const nextYear = Number(event.target.value)

        setMonthlyLoading(true)
        setMonthlyError("")
        setMonthlyYear(nextYear)
    }

    const handleYearlyScopeChange = (event) => {
        setYearlyLoading(true)
        setYearlyError("")
        setYearlyScope(event.target.value)
    }

    return (
        <div className="Diary-Page">
            <Navbar />

            <main id="main-content" className="Diary-Main">
                <header className="Diary-Header">
                    <Link to="/home" className="Diary-Back">
                        <ArrowLeftIcon />
                        Back to home
                    </Link>

                    <div className="Diary-Header-Row">
                        <div>
                            <span className="Eyebrow">Your private viewing diary</span>
                            <h1>Diary &amp; statistics</h1>
                            <p>
                                Log every movie and TV show you watch, revisit old
                                favourites, and watch your viewing habits take shape
                                over time. Only you can see this page.
                            </p>
                        </div>

                        {
                            overview && hasAnyEntries && (
                                <span className="Badge Diary-Count">
                                    {overview.totalEntries} {overview.totalEntries === 1 ? "viewing" : "viewings"}
                                </span>
                            )
                        }
                    </div>
                </header>

                {
                    unauthorized ? (
                        <section className="Diary-Section">
                            <div className="State-Card State-Card--error Diary-State">
                                <span className="State-Icon">
                                    <UserIcon />
                                </span>
                                <h2>Please sign in</h2>
                                <p>
                                    Your session has ended. Sign in again to open
                                    your private diary.
                                </p>
                                <Link to="/login" className="Button Button--primary">
                                    Sign in
                                </Link>
                            </div>
                        </section>
                    ) : overviewLoading && !overview ? (
                        <DiaryOverviewSkeleton />
                    ) : overviewError && !overview ? (
                        <section className="Diary-Section">
                            <div className="State-Card State-Card--error Diary-State">
                                <span className="State-Icon">
                                    <BarChartIcon />
                                </span>
                                <h2>Couldn&apos;t load your diary</h2>
                                <p>{overviewError}</p>
                                <button
                                    type="button"
                                    className="Button Button--primary"
                                    onClick={requestStatsRefresh}
                                >
                                    Try again
                                </button>
                            </div>
                        </section>
                    ) : overview ? (
                        <>
                            <section
                                className="Diary-Section Diary-Overview"
                                aria-labelledby="diary-overview-title"
                                aria-busy={overviewLoading}
                            >
                                <div className="Diary-Overview-Grid">
                                    <div className="Diary-Overview-Stats">
                                        <div className="Diary-Section-Head">
                                            <div>
                                                <span className="Eyebrow">At a glance</span>
                                                <h2 id="diary-overview-title">
                                                    Your viewing totals
                                                </h2>
                                            </div>
                                        </div>

                                        <dl className="Diary-Stat-Grid">
                                            <div className="Diary-Stat">
                                                <dt className="Diary-Stat-Label">
                                                    <BookOpenIcon />
                                                    Total viewings
                                                </dt>
                                                <dd className="Diary-Stat-Value">
                                                    {Number(overview.totalEntries) || 0}
                                                </dd>
                                                <dd className="Diary-Stat-Hint">
                                                    {Number(overview.movieEntries) || 0} movie · {Number(overview.tvEntries) || 0} TV
                                                </dd>
                                            </div>

                                            <div className="Diary-Stat">
                                                <dt className="Diary-Stat-Label">
                                                    <FilmIcon />
                                                    Unique movies
                                                </dt>
                                                <dd className="Diary-Stat-Value">
                                                    {Number(overview.uniqueMovies) || 0}
                                                </dd>
                                                <dd className="Diary-Stat-Hint">
                                                    Distinct films
                                                </dd>
                                            </div>

                                            <div className="Diary-Stat">
                                                <dt className="Diary-Stat-Label">
                                                    <TvIcon />
                                                    TV shows
                                                </dt>
                                                <dd className="Diary-Stat-Value">
                                                    {Number(overview.uniqueTvShows) || 0}
                                                </dd>
                                                <dd className="Diary-Stat-Hint">
                                                    Distinct series
                                                </dd>
                                            </div>

                                            <div className="Diary-Stat">
                                                <dt className="Diary-Stat-Label">
                                                    <RewatchIcon />
                                                    Rewatches
                                                </dt>
                                                <dd className="Diary-Stat-Value">
                                                    {Number(overview.totalRewatches) || 0}
                                                </dd>
                                                <dd className="Diary-Stat-Hint">
                                                    Repeat viewings
                                                </dd>
                                            </div>

                                            <div className="Diary-Stat">
                                                <dt className="Diary-Stat-Label">
                                                    <CalendarIcon />
                                                    Viewing days
                                                </dt>
                                                <dd className="Diary-Stat-Value">
                                                    {Number(overview.viewingDays) || 0}
                                                </dd>
                                                <dd className="Diary-Stat-Hint">
                                                    Days with a viewing
                                                </dd>
                                            </div>
                                        </dl>

                                        {
                                            overviewError && (
                                                <p className="Diary-Refresh-Note" role="status">
                                                    Couldn&apos;t refresh totals.{" "}
                                                    <button
                                                        type="button"
                                                        className="Diary-LinkButton"
                                                        onClick={requestStatsRefresh}
                                                    >
                                                        Try again
                                                    </button>
                                                </p>
                                            )
                                        }
                                    </div>

                                    <aside
                                        className="Diary-Recent"
                                        aria-labelledby="diary-recent-title"
                                    >
                                        <div className="Diary-Recent-Head">
                                            <h3 id="diary-recent-title">Recent activity</h3>
                                            {hasAnyEntries && <span>Latest 5</span>}
                                        </div>

                                        {
                                            recentEntries.length > 0 ? (
                                                <ul className="Diary-Recent-List">
                                                    {
                                                        recentEntries.map((entry) => {
                                                            const mediaType = entry.mediaType === "tv"
                                                                ? "tv"
                                                                : "movie"
                                                            const path = mediaType === "tv"
                                                                ? `/tv/${entry.tmdbId}`
                                                                : `/movie/${entry.tmdbId}`
                                                            const dateValue = entry.watchedDate
                                                                || toWatchedDateInput(entry)

                                                            return (
                                                                <li key={entry.id}>
                                                                    <Link
                                                                        to={path}
                                                                        className="Diary-Recent-Item"
                                                                    >
                                                                        <DiaryPoster
                                                                            src={entry.posterUrl}
                                                                            mediaType={mediaType}
                                                                            className="Diary-Recent-Poster"
                                                                        />

                                                                        <span className="Diary-Recent-Body">
                                                                            <span className="Diary-Recent-Title">
                                                                                {entry.title || "Untitled"}
                                                                            </span>

                                                                            <span className="Diary-Recent-Meta">
                                                                                <span>
                                                                                    {getMediaTypeLabel(mediaType)}
                                                                                </span>
                                                                                <span aria-hidden="true">·</span>
                                                                                <span>
                                                                                    {formatWatchedDateLocal(dateValue)}
                                                                                </span>
                                                                            </span>

                                                                            <span className="Diary-Recent-Tags">
                                                                                <span
                                                                                    className={
                                                                                        `Diary-WatchTag${entry.isRewatch ? " is-rewatch" : ""}`
                                                                                    }
                                                                                >
                                                                                    {getWatchBadgeLabel(entry)}
                                                                                </span>
                                                                            </span>
                                                                        </span>
                                                                    </Link>
                                                                </li>
                                                            )
                                                        })
                                                    }
                                                </ul>
                                            ) : (
                                                <p className="Diary-Recent-Empty">
                                                    Nothing logged yet. Your latest
                                                    viewings will appear here.
                                                </p>
                                            )
                                        }
                                    </aside>
                                </div>
                            </section>

                            {
                                hasAnyEntries ? (
                                    <>
                                        <section
                                            className="Diary-Section Diary-Monthly"
                                            aria-labelledby="diary-monthly-title"
                                        >
                                            <div className="Diary-Panel">
                                                <div className="Diary-Panel-Head">
                                                    <div>
                                                        <span className="Eyebrow">Month by month</span>
                                                        <h2 id="diary-monthly-title">
                                                            Monthly activity
                                                        </h2>
                                                        <p className="Diary-Panel-Sub">
                                                            Movies, TV shows and total
                                                            viewings for each month.
                                                        </p>
                                                    </div>

                                                    <label className="Diary-YearField">
                                                        <span>Year</span>
                                                        <select
                                                            className="Select Diary-YearSelect"
                                                            value={monthlyYear}
                                                            onChange={handleMonthlyYearChange}
                                                            aria-label="Select year for monthly statistics"
                                                        >
                                                            {
                                                                monthlyYearOptions.map((year) => (
                                                                    <option key={year} value={year}>
                                                                        {year}
                                                                    </option>
                                                                ))
                                                            }
                                                        </select>
                                                    </label>
                                                </div>

                                                {
                                                    monthlyLoading && !activeMonthlyStats ? (
                                                        <MonthlyPanelSkeleton />
                                                    ) : monthlyError && !activeMonthlyStats ? (
                                                        <div
                                                            className="Diary-InlineState Diary-InlineState--error"
                                                            role="alert"
                                                        >
                                                            <p>{monthlyError}</p>
                                                            <button
                                                                type="button"
                                                                className="Button Button--ghost Button--sm"
                                                                onClick={requestStatsRefresh}
                                                            >
                                                                Try again
                                                            </button>
                                                        </div>
                                                    ) : activeMonthlyStats ? (
                                                        <div
                                                            className={
                                                                `Diary-Monthly-Body${monthlyLoading ? " is-refreshing" : ""}`
                                                            }
                                                        >
                                                            <div className="Diary-Monthly-Summary">
                                                                <div className="Diary-Monthly-Total">
                                                                    <span>Total viewings</span>
                                                                    <strong>
                                                                        {Number(activeMonthlyStats.totalEntries) || 0}
                                                                    </strong>
                                                                </div>
                                                                <div className="Diary-Monthly-Total">
                                                                    <span>Movies</span>
                                                                    <strong>
                                                                        {Number(activeMonthlyStats.totalMovies) || 0}
                                                                    </strong>
                                                                </div>
                                                                <div className="Diary-Monthly-Total">
                                                                    <span>TV shows</span>
                                                                    <strong>
                                                                        {Number(activeMonthlyStats.totalTvShows) || 0}
                                                                    </strong>
                                                                </div>
                                                                <div className="Diary-Monthly-Total Diary-Monthly-Total--wide">
                                                                    <span>Most active month</span>
                                                                    <strong>
                                                                        {
                                                                            activeMonthlyStats.mostActiveMonth
                                                                                ? `${activeMonthlyStats.mostActiveMonth.label} · ${activeMonthlyStats.mostActiveMonth.entries}`
                                                                                : "—"
                                                                        }
                                                                    </strong>
                                                                </div>
                                                            </div>

                                                            {
                                                                Number(activeMonthlyStats.totalEntries) === 0 ? (
                                                                    <p className="Diary-Panel-Empty">
                                                                        No viewings logged in {activeMonthlyStats.year}. Choose another year to look back.
                                                                    </p>
                                                                ) : (
                                                                    <MonthlyActivityChart
                                                                        months={activeMonthlyStats.months}
                                                                        year={activeMonthlyStats.year}
                                                                        mostActiveMonth={activeMonthlyStats.mostActiveMonth}
                                                                    />
                                                                )
                                                            }

                                                            {
                                                                monthlyError && (
                                                                    <p className="Diary-Refresh-Note" role="status">
                                                                        Couldn&apos;t refresh monthly statistics.{" "}
                                                                        <button
                                                                            type="button"
                                                                            className="Diary-LinkButton"
                                                                            onClick={requestStatsRefresh}
                                                                        >
                                                                            Try again
                                                                        </button>
                                                                    </p>
                                                                )
                                                            }
                                                        </div>
                                                    ) : null
                                                }
                                            </div>
                                        </section>

                                        <section
                                            className="Diary-Section Diary-Yearly"
                                            aria-labelledby="diary-yearly-title"
                                        >
                                            <div className="Diary-Panel">
                                                <div className="Diary-Panel-Head">
                                                    <div>
                                                        <span className="Eyebrow">Deep dive</span>
                                                        <h2 id="diary-yearly-title">
                                                            Yearly statistics
                                                        </h2>
                                                        <p className="Diary-Panel-Sub">
                                                            Unique titles, rewatches, genres and
                                                            favourite actors from your logged viewings.
                                                        </p>
                                                    </div>

                                                    <label className="Diary-YearField">
                                                        <span>Period</span>
                                                        <select
                                                            className="Select Diary-YearSelect"
                                                            value={yearlyScope}
                                                            onChange={handleYearlyScopeChange}
                                                            aria-label="Select period for yearly statistics"
                                                        >
                                                            <option value="all">All time</option>
                                                            {
                                                                yearlyYearOptions.map((year) => (
                                                                    <option key={year} value={String(year)}>
                                                                        {year}
                                                                    </option>
                                                                ))
                                                            }
                                                        </select>
                                                    </label>
                                                </div>

                                                {
                                                    yearlyLoading && !activeYearlyStats ? (
                                                        <YearlyPanelSkeleton />
                                                    ) : yearlyError && !activeYearlyStats ? (
                                                        <div
                                                            className="Diary-InlineState Diary-InlineState--error"
                                                            role="alert"
                                                        >
                                                            <p>{yearlyError}</p>
                                                            <button
                                                                type="button"
                                                                className="Button Button--ghost Button--sm"
                                                                onClick={requestStatsRefresh}
                                                            >
                                                                Try again
                                                            </button>
                                                        </div>
                                                    ) : activeYearlyStats ? (
                                                        <div
                                                            className={
                                                                `Diary-Yearly-Body${yearlyLoading ? " is-refreshing" : ""}`
                                                            }
                                                        >
                                                            <div className="Diary-Yearly-Tiles">
                                                                <div className="Diary-YearTile">
                                                                    <span className="Diary-YearTile-Label">
                                                                        Total viewings
                                                                    </span>
                                                                    <strong className="Diary-YearTile-Value">
                                                                        {Number(activeYearlyStats.totalEntries) || 0}
                                                                    </strong>
                                                                    <span className="Diary-YearTile-Hint">
                                                                        {Number(activeYearlyStats.movieEntries) || 0} movie · {Number(activeYearlyStats.tvEntries) || 0} TV
                                                                    </span>
                                                                </div>

                                                                <div className="Diary-YearTile">
                                                                    <span className="Diary-YearTile-Label">
                                                                        Unique movies
                                                                    </span>
                                                                    <strong className="Diary-YearTile-Value">
                                                                        {Number(activeYearlyStats.uniqueMovies) || 0}
                                                                    </strong>
                                                                    <span className="Diary-YearTile-Hint">
                                                                        Distinct films
                                                                    </span>
                                                                </div>

                                                                <div className="Diary-YearTile">
                                                                    <span className="Diary-YearTile-Label">
                                                                        Unique TV shows
                                                                    </span>
                                                                    <strong className="Diary-YearTile-Value">
                                                                        {Number(activeYearlyStats.uniqueTvShows) || 0}
                                                                    </strong>
                                                                    <span className="Diary-YearTile-Hint">
                                                                        Distinct series
                                                                    </span>
                                                                </div>

                                                                <div className="Diary-YearTile">
                                                                    <span className="Diary-YearTile-Label">
                                                                        Rewatches
                                                                    </span>
                                                                    <strong className="Diary-YearTile-Value">
                                                                        {Number(activeYearlyStats.totalRewatches) || 0}
                                                                    </strong>
                                                                    <span className="Diary-YearTile-Hint">
                                                                        Repeat viewings
                                                                    </span>
                                                                </div>

                                                                <div className="Diary-YearTile">
                                                                    <span className="Diary-YearTile-Label">
                                                                        Viewing days
                                                                    </span>
                                                                    <strong className="Diary-YearTile-Value">
                                                                        {Number(activeYearlyStats.viewingDays) || 0}
                                                                    </strong>
                                                                    <span className="Diary-YearTile-Hint">
                                                                        Days with a viewing
                                                                    </span>
                                                                </div>

                                                                <div className="Diary-YearTile">
                                                                    <span className="Diary-YearTile-Label">
                                                                        Most active month
                                                                    </span>
                                                                    <strong className="Diary-YearTile-Value Diary-YearTile-Value--text">
                                                                        {
                                                                            activeYearlyStats.mostActiveMonth
                                                                                ? activeYearlyStats.mostActiveMonth.label
                                                                                : "—"
                                                                        }
                                                                    </strong>
                                                                    <span className="Diary-YearTile-Hint">
                                                                        {
                                                                            activeYearlyStats.mostActiveMonth
                                                                                ? `${activeYearlyStats.mostActiveMonth.entries} ${activeYearlyStats.mostActiveMonth.entries === 1 ? "viewing" : "viewings"}`
                                                                                : "No activity"
                                                                        }
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            {
                                                                Number(activeYearlyStats.totalEntries) === 0 ? (
                                                                    <p className="Diary-Panel-Empty">
                                                                        No viewings logged for {activeYearlyStats.isAllTime ? "this period" : activeYearlyStats.year} yet.
                                                                    </p>
                                                                ) : (
                                                                    <div className="Diary-Yearly-Breakdown">
                                                                        <div className="Diary-Breakdown-Col">
                                                                            <div className="Diary-Breakdown-Head">
                                                                                <h3>Top genres</h3>
                                                                                <span>Share of unique titles</span>
                                                                            </div>

                                                                            {
                                                                                Array.isArray(activeYearlyStats.genres)
                                                                                    && activeYearlyStats.genres.length > 0 ? (
                                                                                        <ol className="Diary-Genre-List">
                                                                                            {
                                                                                                activeYearlyStats.genres.map((genre) => {
                                                                                                    const percentage = Math.min(
                                                                                                        100,
                                                                                                        Math.max(0, Number(genre.percentage) || 0)
                                                                                                    )

                                                                                                    return (
                                                                                                        <li
                                                                                                            className="Diary-Genre-Item"
                                                                                                            key={genre.id}
                                                                                                        >
                                                                                                            <div className="Diary-Genre-Row">
                                                                                                                <span className="Diary-Genre-Name">
                                                                                                                    {genre.name}
                                                                                                                </span>
                                                                                                                <span className="Diary-Genre-Meta">
                                                                                                                    {genre.titleCount} {genre.titleCount === 1 ? "title" : "titles"} · {percentage.toFixed(1)}%
                                                                                                                </span>
                                                                                                            </div>
                                                                                                            <div
                                                                                                                className="Diary-Genre-Bar"
                                                                                                                aria-hidden="true"
                                                                                                            >
                                                                                                                <span style={{ width: `${percentage}%` }} />
                                                                                                            </div>
                                                                                                        </li>
                                                                                                    )
                                                                                                })
                                                                                            }
                                                                                        </ol>
                                                                                    ) : (
                                                                                        <p className="Diary-Breakdown-Empty">
                                                                                            No genre data is available for these viewings yet.
                                                                                        </p>
                                                                                    )
                                                                            }
                                                                        </div>

                                                                        <div className="Diary-Breakdown-Col">
                                                                            <div className="Diary-Breakdown-Head">
                                                                                <h3>Favourite actors</h3>
                                                                                <span>Ranked by unique watched titles</span>
                                                                            </div>

                                                                            {
                                                                                Array.isArray(activeYearlyStats.actors)
                                                                                    && activeYearlyStats.actors.length > 0 ? (
                                                                                        <ol className="Diary-Actor-List">
                                                                                            {
                                                                                                activeYearlyStats.actors.map((actor, index) => (
                                                                                                    <li key={actor.id}>
                                                                                                        <Link
                                                                                                            to={`/person/${actor.id}`}
                                                                                                            className="Diary-Actor-Item"
                                                                                                        >
                                                                                                            <span
                                                                                                                className="Diary-Actor-Rank"
                                                                                                                aria-hidden="true"
                                                                                                            >
                                                                                                                {index + 1}
                                                                                                            </span>

                                                                                                            <ActorAvatar
                                                                                                                profileUrl={actor.profileUrl}
                                                                                                            />

                                                                                                            <span className="Diary-Actor-Body">
                                                                                                                <span className="Diary-Actor-Name">
                                                                                                                    {actor.name}
                                                                                                                </span>
                                                                                                                <span className="Diary-Actor-Meta">
                                                                                                                    {actor.titleCount} {actor.titleCount === 1 ? "title" : "titles"} · {actor.entryCount} {actor.entryCount === 1 ? "viewing" : "viewings"}
                                                                                                                </span>
                                                                                                            </span>

                                                                                                            <ArrowRightIcon className="Diary-Actor-Arrow" />
                                                                                                        </Link>
                                                                                                    </li>
                                                                                                ))
                                                                                            }
                                                                                        </ol>
                                                                                    ) : (
                                                                                        <p className="Diary-Breakdown-Empty">
                                                                                            No cast data is available for these viewings yet.
                                                                                        </p>
                                                                                    )
                                                                            }
                                                                        </div>
                                                                    </div>
                                                                )
                                                            }

                                                            {
                                                                yearlyError && (
                                                                    <p className="Diary-Refresh-Note" role="status">
                                                                        Couldn&apos;t refresh yearly statistics.{" "}
                                                                        <button
                                                                            type="button"
                                                                            className="Diary-LinkButton"
                                                                            onClick={requestStatsRefresh}
                                                                        >
                                                                            Try again
                                                                        </button>
                                                                    </p>
                                                                )
                                                            }
                                                        </div>
                                                    ) : null
                                                }
                                            </div>
                                        </section>

                                        <section
                                            id="diary-history"
                                            className="Diary-Section Diary-History"
                                            aria-labelledby="diary-history-title"
                                        >
                                            <div className="Diary-Panel">
                                                <div className="Diary-Panel-Head Diary-History-Head">
                                                    <div>
                                                        <span className="Eyebrow">Full log</span>
                                                        <h2 id="diary-history-title">
                                                            Viewing history
                                                        </h2>
                                                        <p className="Diary-Panel-Sub">
                                                            Every viewing, newest or oldest first.
                                                            Edit a date or remove a viewing at any time.
                                                        </p>
                                                    </div>

                                                    <div className="Diary-History-Controls">
                                                        <div
                                                            className="Diary-Filters"
                                                            role="group"
                                                            aria-label="Filter diary entries by media type"
                                                        >
                                                            {
                                                                FILTERS.map((item) => (
                                                                    <button
                                                                        key={item.key}
                                                                        type="button"
                                                                        className={
                                                                            `Diary-Filter${filter === item.key ? " is-active" : ""}`
                                                                        }
                                                                        aria-pressed={filter === item.key}
                                                                        onClick={() => handleFilterChange(item.key)}
                                                                    >
                                                                        {item.key === "movie" && <FilmIcon />}
                                                                        {item.key === "tv" && <TvIcon />}
                                                                        {item.label}
                                                                        <span>{filterCounts[item.key]}</span>
                                                                    </button>
                                                                ))
                                                            }
                                                        </div>

                                                        <label className="Diary-SortField">
                                                            <span className="Diary-SortLabel">Sort</span>
                                                            <select
                                                                className="Select Diary-SortSelect"
                                                                value={sort}
                                                                onChange={handleSortChange}
                                                                aria-label="Sort viewings"
                                                            >
                                                                {
                                                                    SORTS.map((item) => (
                                                                        <option key={item.key} value={item.key}>
                                                                            {item.label}
                                                                        </option>
                                                                    ))
                                                                }
                                                            </select>
                                                        </label>
                                                    </div>
                                                </div>

                                                <div
                                                    className="Diary-History-Body"
                                                    aria-live="polite"
                                                    aria-busy={listLoading}
                                                >
                                                    {
                                                        listLoading ? (
                                                            <HistorySkeleton />
                                                        ) : listError ? (
                                                            <div
                                                                className="Diary-InlineState Diary-InlineState--error"
                                                                role="alert"
                                                            >
                                                                <p>{listError}</p>
                                                                <button
                                                                    type="button"
                                                                    className="Button Button--ghost Button--sm"
                                                                    onClick={handleListRetry}
                                                                >
                                                                    Try again
                                                                </button>
                                                            </div>
                                                        ) : entries.length === 0 ? (
                                                            <div className="State-Card Diary-Filter-Empty">
                                                                <span className="State-Icon">
                                                                    {filter === "tv" ? <TvIcon /> : <FilmIcon />}
                                                                </span>
                                                                <h3>
                                                                    {
                                                                        filter === "all"
                                                                            ? "No viewings logged yet"
                                                                            : filter === "tv"
                                                                                ? "No TV shows in your diary yet"
                                                                                : "No movies in your diary yet"
                                                                    }
                                                                </h3>
                                                                <p>
                                                                    {
                                                                        filter === "all"
                                                                            ? "Mark a movie or TV show as watched to start your private viewing history."
                                                                            : "You have logged other titles, but none in this category. Switch the filter or browse something new."
                                                                    }
                                                                </p>
                                                                <div className="Diary-State-Actions">
                                                                    {
                                                                        filter !== "all" && (
                                                                            <button
                                                                                type="button"
                                                                                className="Button Button--primary"
                                                                                onClick={() => handleFilterChange("all")}
                                                                            >
                                                                                Show all viewings
                                                                            </button>
                                                                        )
                                                                    }
                                                                    <Link
                                                                        to={filter === "tv" ? "/tv" : "/movies"}
                                                                        className="Button Button--ghost"
                                                                    >
                                                                        {filter === "tv" ? "Browse TV shows" : "Browse movies"}
                                                                    </Link>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <>
                                                                <ul className="Diary-History-List">
                                                                    {
                                                                        entries.map((entry) => (
                                                                            <DiaryEntryRow
                                                                                key={entry.id}
                                                                                entry={entry}
                                                                                onChanged={handleEntryChanged}
                                                                            />
                                                                        ))
                                                                    }
                                                                </ul>

                                                                <div className="Diary-History-Footer">
                                                                    <p className="Diary-History-Count">
                                                                        Showing {entries.length} of {pagination.total} {pagination.total === 1 ? "viewing" : "viewings"}
                                                                    </p>

                                                                    {
                                                                        loadMoreError && (
                                                                            <p className="Diary-LoadMore-Error" role="alert">
                                                                                {loadMoreError}
                                                                            </p>
                                                                        )
                                                                    }

                                                                    {
                                                                        pagination.hasMore && (
                                                                            <button
                                                                                type="button"
                                                                                className="Button Button--secondary Diary-LoadMore"
                                                                                onClick={handleLoadMore}
                                                                                disabled={listLoadingMore || listLoading}
                                                                            >
                                                                                {
                                                                                    listLoadingMore
                                                                                        ? "Loading more..."
                                                                                        : loadMoreError
                                                                                            ? "Try loading more again"
                                                                                            : "Load more viewings"
                                                                                }
                                                                            </button>
                                                                        )
                                                                    }
                                                                </div>
                                                            </>
                                                        )
                                                    }
                                                </div>
                                            </div>
                                        </section>
                                    </>
                                ) : (
                                    <section className="Diary-Section">
                                        <div className="State-Card Diary-State">
                                            <span className="State-Icon">
                                                <BookOpenIcon />
                                            </span>
                                            <h2>Your diary is ready for its first entry</h2>
                                            <p>
                                                Open any movie or TV show and choose
                                                &ldquo;Mark watched&rdquo; to log when you saw it.
                                                Rewatches, dates and statistics will appear
                                                here — privately for your account only.
                                            </p>
                                            <div className="Diary-State-Actions">
                                                <Link to="/movies" className="Button Button--primary">
                                                    <FilmIcon />
                                                    Browse movies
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
                                    </section>
                                )
                            }
                        </>
                    ) : null
                }
            </main>

            <SiteFooter />
        </div>
    )
}

export default Diary
