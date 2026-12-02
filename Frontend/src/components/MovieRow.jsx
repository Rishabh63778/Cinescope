import { useCallback, useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import MovieCard from "./MovieCard.jsx"

const SKELETON_ITEMS = Array.from({ length: 6 })

function MovieRow({
    title,
    subtitle,
    movies = [],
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
        window.addEventListener("resize", updateScrollState)

        return () => {
            track.removeEventListener("scroll", updateScrollState)
            window.removeEventListener("resize", updateScrollState)
        }
    }, [updateScrollState, movies, loading])

    const scrollBy = (direction) => {
        const track = trackRef.current

        if (!track) return

        track.scrollBy({
            left: direction * Math.max(track.clientWidth * 0.8, 280),
            behavior: "smooth"
        })
    }

    const skeletonItems = Array.from({ length: skeletonCount || SKELETON_ITEMS.length })

    return (
        <section className="Movie-Row">
            <div className="Movie-Row-Header">
                <div className="Movie-Row-Heading">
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
                                View all <span aria-hidden="true">→</span>
                            </Link>
                        )
                    }

                    {
                        !loading && !error && movies.length > 0 && (
                            <div className="Movie-Row-Arrows">
                                <button
                                    type="button"
                                    onClick={() => scrollBy(-1)}
                                    disabled={!scrollState.canScrollLeft}
                                    aria-label={`Scroll ${title} left`}
                                >
                                    ←
                                </button>
                                <button
                                    type="button"
                                    onClick={() => scrollBy(1)}
                                    disabled={!scrollState.canScrollRight}
                                    aria-label={`Scroll ${title} right`}
                                >
                                    →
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
                    <div className="Movie-Row-Error">
                        <p>{error}</p>
                        {
                            onRetry && (
                                <button type="button" onClick={onRetry}>
                                    Try again
                                </button>
                            )
                        }
                    </div>
                ) : movies.length > 0 ? (
                    <div className="Movie-Row-Track" ref={trackRef}>
                        {
                            movies.map((movie) => (
                                <MovieCard key={movie.id} movie={movie} />
                            ))
                        }
                    </div>
                ) : (
                    <p className="Movie-Row-Empty">No movies available right now.</p>
                )
            }
        </section>
    )
}

export default MovieRow
