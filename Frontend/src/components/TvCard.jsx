import { useState } from "react"
import { Link } from "react-router-dom"
import FavouriteButton from "./FavouriteButton.jsx"
import WatchButton from "./WatchButton.jsx"
import { ArrowRightIcon, StarIcon, TvIcon } from "./Icons.jsx"
import "../styles/TvCard.css"

function TvCard({ show, className = "", onFavouriteToggle, onWatchChange }) {
    const [imageFailed, setImageFailed] = useState(false)

    const posterUrl = show.poster?.url
    const showPoster = Boolean(posterUrl) && !imageFailed
    const showPath = `/tv/${show.id}`
    const rating = Number(show.rating)
    const hasRating = Number.isFinite(rating) && rating > 0
    const genres = show.genre?.slice(0, 2) || []
    const seasonCount = Number(show.numberOfSeasons || show.seasonCount)

    return (
        <article className={`Tv-Card${className ? ` ${className}` : ""}`}>
            <div className="Tv-Card-Media">
                <Link
                    to={showPath}
                    className="Tv-Card-Poster-Link"
                    tabIndex={-1}
                    aria-hidden="true"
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
                </Link>

                {
                    hasRating && (
                        <span className="Tv-Card-Rating">
                            <StarIcon />
                            {rating.toFixed(1)}
                        </span>
                    )
                }

                <FavouriteButton
                    movieId={show.id}
                    mediaType="tv"
                    title={show.title}
                    variant="icon"
                    showLabel={false}
                    className="Tv-Card-Favourite"
                    onToggled={onFavouriteToggle}
                />

                <WatchButton
                    mediaId={show.id}
                    mediaType="tv"
                    title={show.title}
                    posterUrl={posterUrl}
                    releaseDate={show.firstAirDate || show.releaseDate}
                    variant="icon"
                    showLabel={false}
                    className="Tv-Card-Watch"
                    onChanged={onWatchChange}
                />
            </div>

            <div className="Tv-Card-Info">
                <h3>
                    <Link to={showPath}>{show.title}</Link>
                </h3>

                <div className="Tv-Card-Meta">
                    <span>{show.year || "Year TBA"}</span>

                    {
                        Number.isFinite(seasonCount) && seasonCount > 0 && (
                            <>
                                <span className="Dot" aria-hidden="true">·</span>
                                <span>
                                    {seasonCount} {seasonCount === 1 ? "season" : "seasons"}
                                </span>
                            </>
                        )
                    }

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

                <Link to={showPath} className="Tv-Card-Link">
                    View series
                    <ArrowRightIcon />
                </Link>
            </div>
        </article>
    )
}

export default TvCard
