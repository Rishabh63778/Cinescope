import { useState } from "react"
import { CalendarIcon, ClockIcon, StarIcon, TvIcon } from "./Icons.jsx"
import "../styles/EpisodeCard.css"

const formatDate = (value) => {
    if (!value) return null

    const date = new Date(`${value}T00:00:00Z`)

    if (Number.isNaN(date.getTime())) return value

    return new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC"
    }).format(date)
}

function EpisodeCard({ episode }) {
    const [imageFailed, setImageFailed] = useState(false)

    const stillUrl = episode.still?.url || episode.stillUrl || null
    const showStill = Boolean(stillUrl) && !imageFailed
    const rating = Number(episode.rating)
    const hasRating = Number.isFinite(rating) && rating > 0
    const runtime = Number(episode.runtime)
    const hasRuntime = Number.isFinite(runtime) && runtime > 0
    const airDate = formatDate(episode.airDate)
    const episodeCode = [
        Number.isFinite(Number(episode.seasonNumber))
            ? `S${String(episode.seasonNumber).padStart(2, "0")}`
            : null,
        Number.isFinite(Number(episode.episodeNumber))
            ? `E${String(episode.episodeNumber).padStart(2, "0")}`
            : null
    ].filter(Boolean).join("")

    return (
        <article className="Episode-Card">
            <div className="Episode-Card-Media">
                {
                    showStill ? (
                        <img
                            src={stillUrl}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            onError={() => setImageFailed(true)}
                        />
                    ) : (
                        <span className="Episode-Card-Fallback" aria-hidden="true">
                            <TvIcon />
                        </span>
                    )
                }

                {
                    episodeCode && (
                        <span className="Episode-Card-Code">{episodeCode}</span>
                    )
                }
            </div>

            <div className="Episode-Card-Body">
                <h3>{episode.name || "Untitled episode"}</h3>

                <div className="Episode-Card-Meta">
                    {
                        airDate && (
                            <span>
                                <CalendarIcon />
                                {airDate}
                            </span>
                        )
                    }

                    {
                        hasRuntime && (
                            <span>
                                <ClockIcon />
                                {runtime}m
                            </span>
                        )
                    }

                    {
                        hasRating && (
                            <span className="Episode-Card-Rating">
                                <StarIcon />
                                {rating.toFixed(1)}
                            </span>
                        )
                    }
                </div>

                <p className="Episode-Card-Overview">
                    {episode.overview || "No overview is available for this episode yet."}
                </p>
            </div>
        </article>
    )
}

export default EpisodeCard
