import { useState } from "react"
import { Link } from "react-router-dom"
import {
    ArrowRightIcon,
    ExternalLinkIcon,
    FilmIcon
} from "./Icons.jsx"

const TMDB_COLLECTION_URL = "https://www.themoviedb.org/collection"

const getYear = (value) => {
    const year = Number(String(value || "").slice(0, 4))

    return Number.isFinite(year) && year > 0 ? year : null
}

const buildMeta = (collection) => {
    const movieCount = Number(collection.movieCount)
    const firstYear = getYear(collection.firstReleaseDate)
    const lastYear = getYear(collection.lastReleaseDate)
    const meta = []

    if (Number.isFinite(movieCount) && movieCount > 0) {
        meta.push(`${movieCount} ${movieCount === 1 ? "film" : "films"}`)
    }

    if (firstYear && lastYear && firstYear !== lastYear) {
        meta.push(`${firstYear}–${lastYear}`)
    }
    else if (firstYear) {
        meta.push(String(firstYear))
    }

    return meta.join(" · ")
}

function MovieCollectionCard({ collection }) {
    const [backdropFailed, setBackdropFailed] = useState(false)
    const [posterFailed, setPosterFailed] = useState(false)

    if (!collection?.id || !collection.name) return null

    const backdropUrl = backdropFailed ? null : collection.backdrop?.url
    const posterUrl = posterFailed ? null : collection.poster?.url
    const imageUrl = backdropUrl || posterUrl || null
    const usingBackdrop = Boolean(backdropUrl)
    const meta = buildMeta(collection)

    const handleImageError = () => {
        if (usingBackdrop) {
            setBackdropFailed(true)
        }
        else {
            setPosterFailed(true)
        }
    }

    const collectionPath = `/collection/${collection.id}`

    return (
        <section
            className={`Detail-Collection${imageUrl ? "" : " Detail-Collection--Fallback"}`}
            aria-labelledby={`collection-${collection.id}-heading`}
        >
            {
                imageUrl ? (
                    <img
                        className="Detail-Collection-Image"
                        src={imageUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onError={handleImageError}
                    />
                ) : (
                    <span className="Detail-Collection-Art" aria-hidden="true">
                        <FilmIcon />
                    </span>
                )
            }

            <Link
                to={collectionPath}
                className="Detail-Collection-Overlay"
                aria-label={`Explore ${collection.name}`}
            />

            <div className="Detail-Collection-Content">
                <span className="Detail-Collection-Eyebrow">
                    Part of the collection
                </span>

                <h2 id={`collection-${collection.id}-heading`}>
                    {collection.name}
                </h2>

                {meta && <p className="Detail-Collection-Meta">{meta}</p>}

                <div className="Detail-Collection-Actions">
                    <span className="Detail-Collection-Link" aria-hidden="true">
                        Explore Collection
                        <ArrowRightIcon />
                    </span>

                    <a
                        className="Detail-Collection-Tmdb"
                        href={`${TMDB_COLLECTION_URL}/${collection.id}`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(event) => event.stopPropagation()}
                    >
                        View on TMDB
                        <ExternalLinkIcon />
                    </a>
                </div>
            </div>
        </section>
    )
}

export default MovieCollectionCard
