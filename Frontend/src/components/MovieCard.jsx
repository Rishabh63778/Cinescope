import { useState } from "react"
import { Link } from "react-router-dom"
import FavouriteButton from "./FavouriteButton.jsx"
import WatchButton from "./WatchButton.jsx"
import { PlayIcon, StarIcon } from "./Icons.jsx"
import "../styles/MovieCard.css"

function MovieCard({ movie, className = "", onFavouriteToggle, onWatchChange, showOverview = false }) {
    const [imageFailed, setImageFailed] = useState(false)

    const posterUrl = movie.poster?.url
    const showPoster = Boolean(posterUrl) && !imageFailed
    const rating = Number(movie.rating)
    const hasRating = Number.isFinite(rating) && rating > 0
    const genres = movie.genre?.slice(0, 2) || []
    const moviePath = `/movie/${movie.id}`

    return (
        <article className={`Movie-Card${className ? ` ${className}` : ""}`}>
            <div className="Movie-Card-Media">
                <Link
                    to={moviePath}
                    className="Movie-Card-Poster-Link"
                    tabIndex={-1}
                    aria-hidden="true"
                >
                    {
                        showPoster ? (
                            <img
                                className="Movie-Card-Poster"
                                src={posterUrl}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                onError={() => setImageFailed(true)}
                            />
                        ) : (
                            <span className="Movie-Card-Fallback">
                                <span>{movie.title}</span>
                            </span>
                        )
                    }

                    <span className="Movie-Card-Scrim" aria-hidden="true" />
                    <span className="Movie-Card-Play" aria-hidden="true">
                        <PlayIcon />
                    </span>
                </Link>

                {
                    hasRating && (
                        <span className="Movie-Card-Rating">
                            <StarIcon />
                            {rating.toFixed(1)}
                        </span>
                    )
                }

                <FavouriteButton
                    movieId={movie.id}
                    title={movie.title}
                    variant="icon"
                    showLabel={false}
                    className="Movie-Card-Favourite"
                    onToggled={onFavouriteToggle}
                />

                <WatchButton
                    mediaId={movie.id}
                    mediaType="movie"
                    title={movie.title}
                    posterUrl={posterUrl}
                    releaseDate={movie.releaseDate}
                    variant="icon"
                    showLabel={false}
                    className="Movie-Card-Watch"
                    onChanged={onWatchChange}
                />
            </div>

            <div className="Movie-Card-Body">
                <h3 className="Movie-Card-Title">
                    <Link to={moviePath}>{movie.title}</Link>
                </h3>

                <div className="Movie-Card-Meta">
                    <span>{movie.year || "Year TBA"}</span>

                    {
                        genres.length > 0 && (
                            <>
                                <span className="Movie-Card-Dot" aria-hidden="true">·</span>
                                <span className="Movie-Card-Genres">
                                    {genres.join(" / ")}
                                </span>
                            </>
                        )
                    }
                </div>

                {
                    showOverview && movie.overview && (
                        <p className="Movie-Card-Overview">
                            {movie.overview}
                        </p>
                    )
                }
            </div>
        </article>
    )
}

export default MovieCard
