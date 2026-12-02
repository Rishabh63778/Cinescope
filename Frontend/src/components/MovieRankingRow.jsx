import { useNavigate } from "react-router-dom"

const formatVotes = (value) => {
    const votes = Number(value)

    if (!Number.isFinite(votes) || votes <= 0) return null

    return new Intl.NumberFormat("en-US", {
        notation: "compact",
        maximumFractionDigits: 1
    }).format(votes)
}

function MovieRankingRow({ movie, rank }) {
    const navigate = useNavigate()

    const openMovie = () => {
        navigate(`/movie/${movie.id}`)
    }

    const handleKeyDown = (event) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault()
            openMovie()
        }
    }

    const rating = Number(movie.rating)
    const displayRating = Number.isFinite(rating) && rating > 0
        ? rating.toFixed(1)
        : "N/A"
    const voteCount = formatVotes(movie.voteCount)
    const genres = movie.genre?.slice(0, 3) || []

    return (
        <article
            className="Ranking-Row"
            onClick={openMovie}
            onKeyDown={handleKeyDown}
            role="button"
            tabIndex={0}
            aria-label={`Rank ${rank}: ${movie.title}. View movie details`}
        >
            <div className="Ranking-Number" aria-hidden="true">
                {rank}
            </div>

            <div className="Ranking-Poster">
                {
                    movie.poster?.url ? (
                        <img
                            src={movie.poster.url}
                            alt={`${movie.title} poster`}
                            loading="lazy"
                        />
                    ) : (
                        <div className="Ranking-Poster-Fallback">
                            {movie.title}
                        </div>
                    )
                }
            </div>

            <div className="Ranking-Info">
                <div className="Ranking-Title-Row">
                    <h3>{movie.title}</h3>
                    {
                        movie.year && (
                            <span className="Ranking-Year">{movie.year}</span>
                        )
                    }
                </div>

                {
                    genres.length > 0 && (
                        <div className="Ranking-Genres">
                            {
                                genres.map((genre) => (
                                    <span key={genre}>{genre}</span>
                                ))
                            }
                        </div>
                    )
                }

                <p className="Ranking-Overview">{movie.description}</p>

                {
                    voteCount && (
                        <p className="Ranking-Votes">
                            {voteCount} TMDB votes
                        </p>
                    )
                }
            </div>

            <div className="Ranking-Score">
                <span className="Ranking-Score-Label">TMDB</span>
                <strong>{displayRating}</strong>
                <span className="Ranking-Score-Star" aria-hidden="true">★</span>
            </div>
        </article>
    )
}

export default MovieRankingRow
