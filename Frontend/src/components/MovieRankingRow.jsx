import { Link } from "react-router-dom"
import { StarIcon } from "./Icons.jsx"

const formatVotes = (value) => {
    const votes = Number(value)

    if (!Number.isFinite(votes) || votes <= 0) return null

    return new Intl.NumberFormat("en-US", {
        notation: "compact",
        maximumFractionDigits: 1
    }).format(votes)
}

function MovieRankingRow({ movie, rank }) {
    const rating = Number(movie.rating)
    const displayRating = Number.isFinite(rating) && rating > 0
        ? rating.toFixed(1)
        : "N/A"
    const voteCount = formatVotes(movie.voteCount)
    const genres = movie.genre?.slice(0, 3) || []

    return (
        <Link
            to={`/movie/${movie.id}`}
            className="Ranking-Row"
            aria-label={`Rank ${rank}: ${movie.title}. View movie details`}
        >
            <span className="Ranking-Number" aria-hidden="true">
                {String(rank).padStart(2, "0")}
            </span>

            <span className="Ranking-Poster">
                {
                    movie.poster?.url ? (
                        <img
                            src={movie.poster.url}
                            alt={`${movie.title} poster`}
                            loading="lazy"
                        />
                    ) : (
                        <span className="Ranking-Poster-Fallback">
                            {movie.title}
                        </span>
                    )
                }
            </span>

            <span className="Ranking-Info">
                <span className="Ranking-Title-Row">
                    <strong className="Ranking-Title">{movie.title}</strong>
                    {
                        movie.year && (
                            <span className="Ranking-Year">{movie.year}</span>
                        )
                    }
                </span>

                {
                    genres.length > 0 && (
                        <span className="Ranking-Genres">
                            {
                                genres.map((genre) => (
                                    <span key={genre}>{genre}</span>
                                ))
                            }
                        </span>
                    )
                }

                <span className="Ranking-Overview">{movie.description}</span>

                {
                    voteCount && (
                        <span className="Ranking-Votes">
                            {voteCount} TMDB votes
                        </span>
                    )
                }
            </span>

            <span className="Ranking-Score">
                <span className="Ranking-Score-Label">TMDB rating</span>
                <strong>{displayRating}</strong>
                <StarIcon className="Ranking-Score-Star" />
            </span>
        </Link>
    )
}

export default MovieRankingRow
