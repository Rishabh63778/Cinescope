import { useState } from "react"
import { FilmIcon, TvIcon } from "./Icons.jsx"
import "../styles/DiaryPoster.css"

// Poster thumbnail with a graceful fallback when TMDB has no artwork or the
// image fails to load. Size and radius are supplied by the parent modifier.
function DiaryPoster({ src, alt = "", mediaType = "movie", className = "" }) {
    const [failed, setFailed] = useState(false)
    const showImage = Boolean(src) && !failed
    const FallbackIcon = mediaType === "tv" ? TvIcon : FilmIcon

    return (
        <span className={`Diary-Poster${className ? ` ${className}` : ""}`}>
            {
                showImage ? (
                    <img
                        src={src}
                        alt={alt}
                        loading="lazy"
                        decoding="async"
                        onError={() => setFailed(true)}
                    />
                ) : (
                    <FallbackIcon />
                )
            }
        </span>
    )
}

export default DiaryPoster
