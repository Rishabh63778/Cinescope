import { useState } from "react"
import { Link } from "react-router-dom"
import { StarIcon } from "./Icons.jsx"
import "../styles/FilmographyCard.css"

function FilmographyCard({ credit }) {
    const [imageFailed, setImageFailed] = useState(false)

    const posterUrl = credit.poster?.url
    const showPoster = Boolean(posterUrl) && !imageFailed
    const mediaType = credit.mediaType || credit.type || "movie"
    const mediaPath = mediaType === "tv"
        ? `/tv/${credit.id}`
        : `/movie/${credit.id}`
    const rating = Number(credit.rating)
    const hasRating = Number.isFinite(rating) && rating > 0

    return (
        <article className="Filmography-Card">
            <Link
                to={mediaPath}
                className="Filmography-Media"
                tabIndex={-1}
                aria-hidden="true"
            >
                {
                    showPoster ? (
                        <img
                            className="Filmography-Poster"
                            src={posterUrl}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            onError={() => setImageFailed(true)}
                        />
                    ) : (
                        <span className="Filmography-Poster Filmography-Fallback">
                            {credit.title}
                        </span>
                    )
                }
            </Link>

            <div className="Filmography-Info">
                <h3>
                    <Link to={mediaPath}>{credit.title}</Link>
                </h3>

                <div className="Filmography-Meta">
                    <span className={`Filmography-Type Filmography-Type--${mediaType}`}>
                        {mediaType === "tv" ? "TV" : "Film"}
                    </span>

                    <span>{credit.year || "Year TBA"}</span>

                    {
                        hasRating && (
                            <>
                                <span className="Dot" aria-hidden="true">·</span>
                                <span className="Filmography-Rating">
                                    <StarIcon />
                                    {rating.toFixed(1)}
                                </span>
                            </>
                        )
                    }
                </div>

                {
                    credit.role && (
                        <p className="Filmography-Role" title={credit.role}>
                            {credit.role}
                        </p>
                    )
                }
            </div>
        </article>
    )
}

export default FilmographyCard
