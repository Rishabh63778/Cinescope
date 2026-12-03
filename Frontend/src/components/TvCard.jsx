import { useState } from "react"
import { ExternalLinkIcon, StarIcon, TvIcon } from "./Icons.jsx"
import "../styles/TvCard.css"

function TvCard({ show }) {
    const [imageFailed, setImageFailed] = useState(false)

    const posterUrl = show.poster?.url
    const showPoster = Boolean(posterUrl) && !imageFailed
    const tmdbUrl = `https://www.themoviedb.org/tv/${show.id}`
    const rating = Number(show.rating)
    const hasRating = Number.isFinite(rating) && rating > 0
    const genres = show.genre?.slice(0, 2) || []

    return (
        <article className="Tv-Card">
            <a
                className="Tv-Card-Media"
                href={tmdbUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open ${show.title} on TMDB`}
            >
                {
                    showPoster ? (
                        <img
                            className="Tv-Card-Poster"
                            src={posterUrl}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            onError={() => setImageFailed(true)}
                        />
                    ) : (
                        <span className="Tv-Card-Fallback">{show.title}</span>
                    )
                }

                <span className="Tv-Card-Scrim" aria-hidden="true" />

                <span className="Tv-Card-Badge">
                    <TvIcon />
                    TV Series
                </span>

                {
                    hasRating && (
                        <span className="Tv-Card-Rating">
                            <StarIcon />
                            {rating.toFixed(1)}
                        </span>
                    )
                }

                <span className="Tv-Card-External" aria-hidden="true">
                    <ExternalLinkIcon />
                </span>
            </a>

            <div className="Tv-Card-Info">
                <h3>
                    <a href={tmdbUrl} target="_blank" rel="noreferrer">
                        {show.title}
                    </a>
                </h3>

                <div className="Tv-Card-Meta">
                    <span>{show.year || "Year TBA"}</span>

                    {
                        genres.length > 0 && (
                            <>
                                <span className="Dot" aria-hidden="true">·</span>
                                <span className="Tv-Card-Genres">
                                    {genres.join(" / ")}
                                </span>
                            </>
                        )
                    }
                </div>

                <span className="Tv-Card-Link">
                    View on TMDB
                    <ExternalLinkIcon />
                </span>
            </div>
        </article>
    )
}

export default TvCard
