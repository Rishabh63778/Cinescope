import MovieCard from "./MovieCard.jsx"
import TvCard from "./TvCard.jsx"
import { FilmIcon, SparkleIcon, TvIcon } from "./Icons.jsx"
import "../styles/Recommendations.css"

function RecommendationCard({ item, onFavouriteToggle, onWatchChange }) {
    if (!item) return null

    const mediaType = item.mediaType === "tv" ? "tv" : "movie"
    const isTv = mediaType === "tv"
    const reason = item.recommendationReason || "Picked from your CineScope activity"
    const score = Number(item.recommendationScore)
    const hasScore = Number.isFinite(score) && score > 0

    return (
        <div className={`Recommendation-Card Recommendation-Card--${mediaType}`}>
            {
                isTv ? (
                    <TvCard
                        show={item}
                        onFavouriteToggle={onFavouriteToggle}
                        onWatchChange={onWatchChange}
                    />
                ) : (
                    <MovieCard
                        movie={item}
                        onFavouriteToggle={onFavouriteToggle}
                        onWatchChange={onWatchChange}
                    />
                )
            }

            <div className="Recommendation-Card-Context">
                <div className="Recommendation-Card-Tags">
                    <span className={`Recommendation-Type Recommendation-Type--${mediaType}`}>
                        {isTv ? <TvIcon /> : <FilmIcon />}
                        {isTv ? "TV Series" : "Movie"}
                    </span>

                    {
                        hasScore && (
                            <span
                                className="Recommendation-Score"
                                title={`Transparent weighted ranking score: ${score.toFixed(1)} / 100`}
                            >
                                <SparkleIcon />
                                Rank {Math.round(score)}
                                <span className="Sr-Only"> out of 100</span>
                            </span>
                        )
                    }
                </div>

                <p className="Recommendation-Reason" title={reason}>
                    <SparkleIcon />
                    <span>{reason}</span>
                </p>
            </div>
        </div>
    )
}

export default RecommendationCard
