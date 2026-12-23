import { useCallback, useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import {
    fetchBecauseYouWatched,
    fetchDiscoverActors,
    fetchPreferredGenres,
    fetchRecommended,
    fetchSimilarToFavourites
} from "../api/recommendations.js"
import RecommendationCard from "./RecommendationCard.jsx"
import {
    BookOpenIcon,
    ChevronDownIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    HeartIcon,
    RewatchIcon,
    SparkleIcon,
    TicketIcon,
    UserIcon
} from "./Icons.jsx"
import {
    RECOMMENDATION_SECTION_PAGE_SIZE,
    createEmptyRecommendationPagination,
    getRecommendationEmptyState,
    getRecommendationErrorMessage,
    getRecommendationFallbackNote,
    getRecommendationItemKey,
    getRecommendationSectionConfig,
    isCanceledRequest,
    isUnauthorizedError,
    mergeRecommendationItems,
    normalizeRecommendationResponse
} from "../utils/recommendations.js"

const SECTION_FETCHERS = {
    recommended: fetchRecommended,
    "because-you-watched": fetchBecauseYouWatched,
    favourites: fetchSimilarToFavourites,
    genres: fetchPreferredGenres,
    actors: fetchDiscoverActors
}

const SECTION_ICONS = {
    sparkle: SparkleIcon,
    book: BookOpenIcon,
    heart: HeartIcon,
    ticket: TicketIcon,
    actor: UserIcon
}

const SKELETON_COUNT = 6

function RecommendationSectionSkeleton() {
    return (
        <div
            className="Recommendation-Row Recommendation-Row--Loading"
            aria-hidden="true"
        >
            {
                Array.from({ length: SKELETON_COUNT }).map((_, index) => (
                    <div className="Recommendation-Skeleton-Card" key={index}>
                        <div className="Skeleton-Block Recommendation-Skeleton-Poster" />

                        <div className="Recommendation-Skeleton-Lines">
                            <div className="Skeleton-Block Recommendation-Skeleton-Line" />
                            <div className="Skeleton-Block Recommendation-Skeleton-Line Recommendation-Skeleton-Line--Short" />
                        </div>

                        <div className="Skeleton-Block Recommendation-Skeleton-Reason" />
                    </div>
                ))
            }
        </div>
    )
}

function RecommendationSection({
    section,
    refreshToken = 0,
    onActivity
}) {
    const config = section || getRecommendationSectionConfig("recommended")
    const fetcher = SECTION_FETCHERS[config.id] || fetchRecommended
    const SectionIcon = SECTION_ICONS[config.icon] || SparkleIcon
    const pageSize = RECOMMENDATION_SECTION_PAGE_SIZE

    const [items, setItems] = useState([])
    const [pagination, setPagination] = useState(() => (
        createEmptyRecommendationPagination(pageSize)
    ))
    const [meta, setMeta] = useState(null)
    const [copy, setCopy] = useState({
        title: config.title,
        subtitle: config.description,
        message: ""
    })
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [unauthorized, setUnauthorized] = useState(false)
    const [reloadKey, setReloadKey] = useState(0)
    const [expanded, setExpanded] = useState(false)
    const [loadingMore, setLoadingMore] = useState(false)
    const [loadMoreError, setLoadMoreError] = useState("")
    const [scrollState, setScrollState] = useState({
        canScrollLeft: false,
        canScrollRight: false
    })

    const rowRef = useRef(null)
    const loadMoreControllerRef = useRef(null)

    useEffect(() => {
        const controller = new AbortController()
        let cancelled = false

        loadMoreControllerRef.current?.abort()
        loadMoreControllerRef.current = null

        const loadSection = async () => {
            setLoading(true)
            setError("")
            setUnauthorized(false)
            setExpanded(false)
            setLoadingMore(false)
            setLoadMoreError("")

            try {
                const response = await fetcher({
                    page: 1,
                    limit: pageSize,
                    signal: controller.signal
                })

                if (cancelled) return

                const normalized = normalizeRecommendationResponse(
                    response,
                    config.id
                )

                setItems(normalized.items)
                setPagination(normalized.pagination)
                setMeta(normalized.meta)
                setCopy({
                    title: normalized.title,
                    subtitle: normalized.subtitle,
                    message: normalized.message
                })
                onActivity?.(config.id, normalized.meta.activity)
            } catch (requestError) {
                if (cancelled || isCanceledRequest(requestError)) return

                setItems([])
                setPagination(createEmptyRecommendationPagination(pageSize))
                setMeta(null)
                setCopy({
                    title: config.title,
                    subtitle: config.description,
                    message: ""
                })
                setUnauthorized(isUnauthorizedError(requestError))
                setError(getRecommendationErrorMessage(requestError))
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        loadSection()

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [
        config.id,
        config.title,
        config.description,
        fetcher,
        pageSize,
        refreshToken,
        reloadKey,
        onActivity
    ])

    useEffect(() => () => {
        loadMoreControllerRef.current?.abort()
    }, [])

    const updateScrollState = useCallback(() => {
        const track = rowRef.current

        if (!track) return

        const maxScroll = track.scrollWidth - track.clientWidth

        setScrollState({
            canScrollLeft: track.scrollLeft > 4,
            canScrollRight: maxScroll > 4 && track.scrollLeft < maxScroll - 4
        })
    }, [])

    const hasItems = items.length > 0

    useEffect(() => {
        const track = rowRef.current

        if (!track || loading || error || expanded || !hasItems) return undefined

        updateScrollState()

        track.addEventListener("scroll", updateScrollState, { passive: true })

        const observer = new ResizeObserver(updateScrollState)
        observer.observe(track)

        return () => {
            track.removeEventListener("scroll", updateScrollState)
            observer.disconnect()
        }
    }, [updateScrollState, loading, error, expanded, hasItems, items.length])

    const scrollRow = (direction) => {
        const track = rowRef.current

        if (!track) return

        track.scrollBy({
            left: direction * Math.max(track.clientWidth * 0.78, 300),
            behavior: "smooth"
        })
    }

    const retry = () => {
        setReloadKey((current) => current + 1)
    }

    const handleLoadMore = async () => {
        if (loadingMore || !pagination.hasMore) return

        const nextPage = pagination.page + 1

        loadMoreControllerRef.current?.abort()

        const controller = new AbortController()
        loadMoreControllerRef.current = controller

        setLoadingMore(true)
        setLoadMoreError("")

        try {
            const response = await fetcher({
                page: nextPage,
                limit: pageSize,
                signal: controller.signal
            })

            if (controller.signal.aborted) return

            const normalized = normalizeRecommendationResponse(response, config.id)

            setItems((current) => (
                mergeRecommendationItems(current, normalized.items)
            ))
            setPagination(normalized.pagination)
            setMeta((current) => ({
                ...(current || {}),
                ...normalized.meta,
                section: normalized.meta.section || current?.section || config.id
            }))
            setCopy((current) => ({
                ...current,
                title: normalized.title,
                subtitle: normalized.subtitle,
                message: normalized.message
            }))
            onActivity?.(config.id, normalized.meta.activity)
        } catch (requestError) {
            if (controller.signal.aborted || isCanceledRequest(requestError)) return

            if (isUnauthorizedError(requestError)) {
                setUnauthorized(true)
                setError(getRecommendationErrorMessage(requestError))
                return
            }

            setLoadMoreError(
                getRecommendationErrorMessage(
                    requestError,
                    "Unable to load more picks right now."
                )
            )
        } finally {
            if (loadMoreControllerRef.current === controller) {
                loadMoreControllerRef.current = null
                setLoadingMore(false)
            }
        }
    }

    const emptyState = getRecommendationEmptyState(config.id, {
        message: copy.message,
        meta
    })
    const fallbackNote = !loading && !error && hasItems
        ? getRecommendationFallbackNote(meta, copy.message)
        : ""
    const totalItems = Math.max(pagination.totalItems, items.length)

    const renderCard = (item) => (
        <RecommendationCard
            key={getRecommendationItemKey(item)}
            item={item}
        />
    )

    return (
        <section
            className={`Recommendation-Section Recommendation-Section--${config.accent}`}
            aria-labelledby={`recommendation-${config.id}-title`}
            aria-busy={loading}
        >
            <div className="Recommendation-Section-Header">
                <div className="Recommendation-Section-Heading">
                    <span className="Recommendation-Section-Eyebrow">
                        <SectionIcon />
                        {config.eyebrow}
                    </span>

                    <h2 id={`recommendation-${config.id}-title`}>
                        {copy.title}
                    </h2>

                    <p className="Recommendation-Section-Description">
                        {copy.subtitle}
                    </p>

                    {
                        fallbackNote && (
                            <p className="Recommendation-Section-Note" role="note">
                                <SparkleIcon />
                                <span>{fallbackNote}</span>
                            </p>
                        )
                    }
                </div>

                {
                    !loading && !error && hasItems && (
                        <div className="Recommendation-Section-Actions">
                            <button
                                type="button"
                                className={`Recommendation-SeeAll${expanded ? " is-expanded" : ""}`}
                                onClick={() => setExpanded((current) => !current)}
                                aria-expanded={expanded}
                                aria-controls={`recommendation-${config.id}-content`}
                                aria-label={
                                    expanded
                                        ? `Collapse ${copy.title} into a row`
                                        : `See all ${copy.title} picks`
                                }
                            >
                                {expanded ? "Show row" : "See all"}
                                <ChevronDownIcon />
                            </button>

                            {
                                !expanded && (
                                    <div className="Recommendation-Arrows">
                                        <button
                                            type="button"
                                            onClick={() => scrollRow(-1)}
                                            disabled={!scrollState.canScrollLeft}
                                            aria-label={`Scroll ${copy.title} left`}
                                        >
                                            <ChevronLeftIcon />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => scrollRow(1)}
                                            disabled={!scrollState.canScrollRight}
                                            aria-label={`Scroll ${copy.title} right`}
                                        >
                                            <ChevronRightIcon />
                                        </button>
                                    </div>
                                )
                            }
                        </div>
                    )
                }
            </div>

            <div id={`recommendation-${config.id}-content`}>
                {
                    loading ? (
                        <>
                            <span className="Sr-Only" role="status">
                                Loading {copy.title}
                            </span>
                            <RecommendationSectionSkeleton />
                        </>
                    ) : error ? (
                        <div
                            className="Recommendation-Inline-State Recommendation-Inline-State--error"
                            role="alert"
                        >
                            <span className="Recommendation-Inline-Icon">
                                <SectionIcon />
                            </span>

                            <div className="Recommendation-Inline-Copy">
                                <strong>
                                    {
                                        unauthorized
                                            ? "Sign in to see your picks"
                                            : "We couldn't load this shelf"
                                    }
                                </strong>
                                <p>{error}</p>
                            </div>

                            <div className="Recommendation-Inline-Actions">
                                {
                                    unauthorized ? (
                                        <Link
                                            to="/login"
                                            state={{ from: "/recommendations" }}
                                            className="Button Button--primary Button--sm"
                                        >
                                            Sign in
                                        </Link>
                                    ) : (
                                        <button
                                            type="button"
                                            className="Button Button--secondary Button--sm"
                                            onClick={retry}
                                        >
                                            <RewatchIcon />
                                            Try again
                                        </button>
                                    )
                                }
                            </div>
                        </div>
                    ) : !hasItems ? (
                        <div className="Recommendation-Empty">
                            <span className="Recommendation-Empty-Icon">
                                <SectionIcon />
                            </span>

                            <div className="Recommendation-Empty-Copy">
                                <h3>{emptyState.title}</h3>
                                <p>{emptyState.description}</p>
                            </div>

                            <div className="Recommendation-Empty-Actions">
                                {
                                    emptyState.actions.map((action) => (
                                        <Link
                                            key={`${action.to}:${action.label}`}
                                            to={action.to}
                                            className={`Button Button--${action.variant || "ghost"} Button--sm`}
                                        >
                                            {action.label}
                                        </Link>
                                    ))
                                }

                                <button
                                    type="button"
                                    className="Button Button--ghost Button--sm"
                                    onClick={retry}
                                >
                                    <RewatchIcon />
                                    Refresh picks
                                </button>
                            </div>
                        </div>
                    ) : expanded ? (
                        <>
                            <div className="Recommendation-Grid">
                                {items.map(renderCard)}
                            </div>

                            <div className="Recommendation-Section-Footer">
                                <p className="Recommendation-Count">
                                    Showing <strong>{items.length}</strong> of{" "}
                                    <strong>{totalItems}</strong>{" "}
                                    {totalItems === 1 ? "pick" : "picks"}
                                </p>

                                <div className="Recommendation-Footer-Actions">
                                    {
                                        pagination.hasMore && (
                                            <button
                                                type="button"
                                                className="Button Button--secondary Button--sm"
                                                onClick={handleLoadMore}
                                                disabled={loadingMore}
                                            >
                                                {
                                                    loadingMore
                                                        ? "Loading more…"
                                                        : "Load more picks"
                                                }
                                            </button>
                                        )
                                    }

                                    <button
                                        type="button"
                                        className="Button Button--ghost Button--sm"
                                        onClick={() => setExpanded(false)}
                                    >
                                        Show row
                                    </button>
                                </div>
                            </div>

                            {
                                loadingMore && (
                                    <p
                                        className="Recommendation-Loading-More"
                                        role="status"
                                    >
                                        Loading more picks…
                                    </p>
                                )
                            }

                            {
                                loadMoreError && (
                                    <div
                                        className="Recommendation-LoadMore-Error"
                                        role="alert"
                                    >
                                        <span>{loadMoreError}</span>
                                        <button
                                            type="button"
                                            className="Button Button--ghost Button--sm"
                                            onClick={handleLoadMore}
                                        >
                                            Try again
                                        </button>
                                    </div>
                                )
                            }
                        </>
                    ) : (
                        <div
                            className="Recommendation-Row"
                            ref={rowRef}
                            tabIndex={0}
                            aria-label={`${copy.title} carousel`}
                        >
                            {items.map(renderCard)}
                        </div>
                    )
                }
            </div>
        </section>
    )
}

export default RecommendationSection
