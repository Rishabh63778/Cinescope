import { useCallback, useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import MovieCard from "./MovieCard.jsx"
import {
    ArrowRightIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    FilmIcon
} from "./Icons.jsx"

function MovieRow({
    title,
    subtitle,
    eyebrow = "",
    movies = [],
    items = null,
    renderItem,
    emptyMessage = "No movies are available in this collection yet.",
    eyebrowIcon: EyebrowIcon = FilmIcon,
    viewAllTo,
    loading = false,
    error = "",
    onRetry,
    children,
    skeletonCount = 6
}) {
    const trackRef = useRef(null)
    const [scrollState, setScrollState] = useState({
        canScrollLeft: false,
        canScrollRight: false
    })

    const collection = Array.isArray(items) ? items : movies
    const collectionSize = collection.length

    const updateScrollState = useCallback(() => {
        const track = trackRef.current

        if (!track) return

        const maxScroll = track.scrollWidth - track.clientWidth

        setScrollState({
            canScrollLeft: track.scrollLeft > 4,
            canScrollRight: maxScroll > 4 && track.scrollLeft < maxScroll - 4
        })
    }, [])

    useEffect(() => {
        const track = trackRef.current

        if (!track) return undefined

        updateScrollState()

        track.addEventListener("scroll", updateScrollState, { passive: true })

        const observer = new ResizeObserver(updateScrollState)
        observer.observe(track)

        return () => {
            track.removeEventListener("scroll", updateScrollState)
            observer.disconnect()
        }
    }, [updateScrollState, collectionSize, loading])

    const scrollBy = (direction) => {
        const track = trackRef.current

        if (!track) return

        track.scrollBy({
            left: direction * Math.max(track.clientWidth * 0.78, 300),
            behavior: "smooth"
        })
    }

    const skeletonItems = Array.from({ length: skeletonCount })

    return (
        <section className="Movie-Row" aria-label={title}>
            <div className="Movie-Row-Header">
                <div className="Movie-Row-Heading">
                    {
                        eyebrow && (
                            <span className="Movie-Row-Eyebrow">
                                <EyebrowIcon />
                                {eyebrow}
                            </span>
                        )
                    }

                    <h2>{title}</h2>

                    {
                        subtitle && (
                            <p>{subtitle}</p>
                        )
                    }

                    {
                        children && (
                            <div className="Movie-Row-Extras">
                                {children}
                            </div>
                        )
                    }
                </div>

                <div className="Movie-Row-Actions">
                    {
                        viewAllTo && (
                            <Link to={viewAllTo} className="Movie-Row-ViewAll">
                                Explore all
                                <ArrowRightIcon />
                            </Link>
                        )
                    }

                    {
                        !loading && !error && collectionSize > 0 && (
                            <div className="Movie-Row-Arrows">
                                <button
                                    type="button"
                                    onClick={() => scrollBy(-1)}
                                    disabled={!scrollState.canScrollLeft}
                                    aria-label={`Scroll ${title} left`}
                                >
                                    <ChevronLeftIcon />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => scrollBy(1)}
                                    disabled={!scrollState.canScrollRight}
                                    aria-label={`Scroll ${title} right`}
                                >
                                    <ChevronRightIcon />
                                </button>
                            </div>
                        )
                    }
                </div>
            </div>

            {
                loading ? (
                    <div className="Movie-Row-Track Movie-Row-Track--Loading" aria-hidden="true">
                        {
                            skeletonItems.map((_, index) => (
                                <div className="Movie-Row-Skeleton" key={index}>
                                    <div className="Skeleton-Block Movie-Row-Skeleton-Poster" />
                                    <div className="Movie-Row-Skeleton-Info">
                                        <div className="Skeleton-Block Movie-Row-Skeleton-Line" />
                                        <div className="Skeleton-Block Movie-Row-Skeleton-Line Movie-Row-Skeleton-Line--Short" />
                                    </div>
                                </div>
                            ))
                        }
                    </div>
                ) : error ? (
                    <div className="Movie-Row-Error" role="alert">
                        <div>
                            <strong>This shelf is taking a moment.</strong>
                            <p>{error}</p>
                        </div>

                        {
                            onRetry && (
                                <button type="button" onClick={onRetry}>
                                    Try again
                                </button>
                            )
                        }
                    </div>
                ) : collectionSize > 0 ? (
                    <div
                        className="Movie-Row-Track"
                        ref={trackRef}
                        tabIndex={0}
                        aria-label={`${title} carousel`}
                    >
                        {
                            renderItem
                                ? collection.map((item) => renderItem(item))
                                : collection.map((movie) => (
                                    <MovieCard key={movie.id} movie={movie} />
                                ))
                        }
                    </div>
                ) : (
                    <p className="Movie-Row-Empty">{emptyMessage}</p>
                )
            }
        </section>
    )
}

export default MovieRow
