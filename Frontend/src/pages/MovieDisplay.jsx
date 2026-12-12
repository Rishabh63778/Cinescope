import { useEffect, useMemo, useState } from "react"
import { Link, useLocation, useParams } from "react-router-dom"
import api from "../api/axios.js"
import FavouriteButton from "../components/FavouriteButton.jsx"
import MovieCard from "../components/MovieCard.jsx"
import Navbar from "../components/Navbar.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import {
    ArrowRightIcon,
    BuildingIcon,
    ClockIcon,
    ExternalLinkIcon,
    FilmIcon,
    PlayIcon,
    StarIcon
} from "../components/Icons.jsx"
import getInitials from "../utils/initials.js"
import { createPersonLinkState } from "../utils/personNavigation.js"
import { buildYouTubeEmbedUrl, resolveTrailerVideo } from "../utils/youtube.js"
import "../styles/MovieDisplay.css"

const formatRuntime = (minutes) => {
    const value = Number(minutes)

    if (!Number.isFinite(value) || value <= 0) return null

    const hours = Math.floor(value / 60)
    const remaining = value % 60

    return hours > 0
        ? `${hours}h ${remaining ? `${remaining}m` : ""}`.trim()
        : `${value}m`
}

const formatMoney = (value) => {
    const amount = Number(value)

    if (!Number.isFinite(amount) || amount <= 0) return null

    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0
    }).format(amount)
}

const formatDate = (value) => {
    if (!value) return null

    const date = new Date(`${value}T00:00:00Z`)

    if (Number.isNaN(date.getTime())) return value

    return new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC"
    }).format(date)
}

const formatVotes = (value) => {
    const votes = Number(value)

    if (!Number.isFinite(votes) || votes <= 0) return null

    return new Intl.NumberFormat("en-US", {
        notation: "compact",
        maximumFractionDigits: 1
    }).format(votes)
}

function DetailSkeleton() {
    return (
        <div className="Movie-Detail-Skeleton" aria-label="Loading movie details">
            <div className="Detail-Hero Detail-Hero--Skeleton">
                <div className="Detail-Container">
                    <div className="Detail-Hero-Grid">
                        <div className="Skeleton-Block Detail-Skeleton-Poster" />

                        <div className="Detail-Skeleton-Info">
                            <div className="Skeleton-Block Detail-Skeleton-Line Detail-Skeleton-Line--Eyebrow" />
                            <div className="Skeleton-Block Detail-Skeleton-Title" />
                            <div className="Skeleton-Block Detail-Skeleton-Line Detail-Skeleton-Line--Short" />
                            <div className="Skeleton-Block Detail-Skeleton-Line" />
                            <div className="Skeleton-Block Detail-Skeleton-Line" />
                            <div className="Skeleton-Block Detail-Skeleton-Line Detail-Skeleton-Line--Medium" />
                            <div className="Detail-Skeleton-Actions">
                                <div className="Skeleton-Block Detail-Skeleton-Button" />
                                <div className="Skeleton-Block Detail-Skeleton-Button" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="Detail-Container">
                <div className="Detail-Skeleton-Sections">
                    <div className="Skeleton-Block Detail-Skeleton-Section" />
                    <div className="Skeleton-Block Detail-Skeleton-Section Detail-Skeleton-Section--Tall" />
                </div>
            </div>
        </div>
    )
}

function MovieDisplay() {
    const { id } = useParams()
    const location = useLocation()

    const [movie, setMovie] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [reloadToken, setReloadToken] = useState(0)

    useEffect(() => {
        let cancelled = false

        const fetchMovie = async () => {
            setLoading(true)
            setError("")
            setMovie(null)

            window.scrollTo(0, 0)

            try {
                const response = await api.get(`/movies/${id}`)

                if (!cancelled) {
                    setMovie(response.data.data)
                }
            } catch (requestError) {
                if (cancelled) return

                setError(
                    requestError.response?.status === 404
                        ? "We couldn't find that film."
                        : requestError.response?.data?.message
                        || "Unable to load this movie right now."
                )
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        fetchMovie()

        return () => {
            cancelled = true
        }
    }, [id, reloadToken])

    const relatedMovies = useMemo(() => {
        if (!movie) return []

        const seen = new Set()
        const combined = [
            ...(movie.similar || []),
            ...(movie.recommendations || [])
        ]

        return combined.filter((item) => {
            if (!item?.id || seen.has(item.id) || item.id === movie.id) {
                return false
            }

            seen.add(item.id)
            return true
        }).slice(0, 12)
    }, [movie])

    const directors = useMemo(() => {
        if (!movie) return []

        return movie.crew?.directorsDetailed?.length > 0
            ? movie.crew.directorsDetailed
            : (movie.crew?.directors || []).map((name) => ({
                id: null,
                name,
                profile: null
            }))
    }, [movie])

    if (loading) {
        return (
            <div className="Movie-Detail">
                <Navbar />

                <main id="main-content">
                    <DetailSkeleton />
                </main>

                <SiteFooter />
            </div>
        )
    }

    if (error || !movie) {
        return (
            <div className="Movie-Detail">
                <Navbar />

                <main id="main-content" className="Detail-State-Main">
                    <div className="State-Card State-Card--error">
                        <span className="State-Icon">
                            <FilmIcon />
                        </span>
                        <h1>{error || "Movie not found"}</h1>
                        <p>
                            The film you are looking for may have moved, or the
                            catalogue is temporarily unavailable.
                        </p>
                        <div className="Detail-State-Actions">
                            <button
                                type="button"
                                className="Button Button--primary"
                                onClick={() => setReloadToken((current) => current + 1)}
                            >
                                Try again
                            </button>
                            <Link to="/home" className="Button Button--ghost">
                                Back to home
                            </Link>
                        </div>
                    </div>
                </main>

                <SiteFooter />
            </div>
        )
    }

    const rating = Number(movie.rating)
    const hasRating = Number.isFinite(rating) && rating > 0
    const runtime = formatRuntime(movie.duration || movie.runtime)
    const releaseDate = formatDate(movie.releaseDate)
    const budget = formatMoney(movie.budget)
    const revenue = formatMoney(movie.revenue)
    const votes = formatVotes(movie.voteCount)
    const keyCrew = movie.crew?.keyCrew || []
    const cast = movie.cast || []
    const companies = movie.productionCompanies || []
    const relatedPath = `https://www.themoviedb.org/movie/${movie.id}`
    const imdbPath = movie.imdbId
        ? `https://www.imdb.com/title/${movie.imdbId}/`
        : null
    const trailer = resolveTrailerVideo(movie)
    const trailerEmbedUrl = buildYouTubeEmbedUrl(trailer?.key)
    const personLinkState = createPersonLinkState(location, "movie", movie.title)

    return (
        <div className="Movie-Detail">
            <Navbar />

            <main id="main-content">
                <article>
                    <header className="Detail-Hero">
                        {
                            movie.backdrop?.url && (
                                <div className="Detail-Hero-Backdrop" aria-hidden="true">
                                    <img src={movie.backdrop.url} alt="" />
                                </div>
                            )
                        }

                        <div className="Detail-Hero-Shade" aria-hidden="true" />

                        <div className="Detail-Container">
                            <nav className="Breadcrumb Detail-Breadcrumb" aria-label="Breadcrumb">
                                <Link to="/home">Home</Link>
                                <span aria-hidden="true">/</span>
                                <Link to="/movies">Movies</Link>
                                <span aria-hidden="true">/</span>
                                <span aria-current="page">{movie.title}</span>
                            </nav>

                            <div className="Detail-Hero-Grid">
                                <div className="Detail-Poster-Wrap">
                                    <div className="Detail-Poster">
                                        {
                                            movie.poster?.url ? (
                                                <img
                                                    src={movie.poster.url}
                                                    alt={`${movie.title} poster`}
                                                />
                                            ) : (
                                                <div className="Detail-Poster-Fallback">
                                                    <FilmIcon />
                                                    <span>{movie.title}</span>
                                                </div>
                                            )
                                        }
                                    </div>

                                    {
                                        hasRating && (
                                            <div className="Detail-Score">
                                                <StarIcon />
                                                <strong>{rating.toFixed(1)}</strong>
                                                <span>
                                                    {votes ? `${votes} votes` : "TMDB rating"}
                                                </span>
                                            </div>
                                        )
                                    }
                                </div>

                                <div className="Detail-Info">
                                    <span className="Detail-Eyebrow">
                                        <FilmIcon />
                                        {movie.status || "Feature film"}
                                    </span>

                                    <h1>{movie.title}</h1>

                                    {
                                        movie.tagline && (
                                            <p className="Detail-Tagline">
                                                “{movie.tagline}”
                                            </p>
                                        )
                                    }

                                    <div className="Detail-Meta">
                                        {hasRating && (
                                            <span className="Detail-Meta-Strong">
                                                <StarIcon />
                                                {rating.toFixed(1)}
                                            </span>
                                        )}

                                        {movie.year && <span>{movie.year}</span>}
                                        {runtime && (
                                            <span>
                                                <ClockIcon />
                                                {runtime}
                                            </span>
                                        )}
                                        {movie.status && <span>{movie.status}</span>}
                                    </div>

                                    {
                                        movie.genres?.length > 0 && (
                                            <div className="Detail-Genres">
                                                {
                                                    movie.genres.map((genre) => (
                                                        <Link
                                                            key={genre.id}
                                                            to={`/movies/genre/${genre.id}`}
                                                            className="Chip"
                                                        >
                                                            {genre.name}
                                                        </Link>
                                                    ))
                                                }
                                            </div>
                                        )
                                    }

                                    <p className="Detail-Overview">
                                        {movie.description}
                                    </p>

                                    <div className="Detail-Actions">
                                        {
                                            trailerEmbedUrl && (
                                                <a
                                                    href="#official-trailer"
                                                    className="Button Button--primary Detail-Action"
                                                >
                                                    <PlayIcon />
                                                    Watch trailer
                                                </a>
                                            )
                                        }

                                        <FavouriteButton
                                            movieId={movie.id}
                                            title={movie.title}
                                            variant="hero"
                                            className="Detail-Action"
                                        />

                                        {
                                            imdbPath && (
                                                <a
                                                    href={imdbPath}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="Button Button--ghost Detail-Action"
                                                >
                                                    IMDb
                                                    <ExternalLinkIcon />
                                                </a>
                                            )
                                        }

                                        {
                                            movie.homepage && (
                                                <a
                                                    href={movie.homepage}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="Button Button--ghost Detail-Action"
                                                >
                                                    Official site
                                                    <ExternalLinkIcon />
                                                </a>
                                            )
                                        }
                                    </div>
                                </div>
                            </div>
                        </div>
                    </header>

                    <div className="Detail-Body Detail-Container">
                        <div className="Detail-Layout">
                            <div className="Detail-Main-Column">
                                {
                                    trailerEmbedUrl && (
                                        <section
                                            className="Detail-Section"
                                            id="official-trailer"
                                            aria-labelledby="trailer-heading"
                                        >
                                            <div className="Detail-Section-Header">
                                                <div>
                                                    <span className="Eyebrow">Watch</span>
                                                    <h2 id="trailer-heading">Official trailer</h2>
                                                </div>
                                            </div>

                                            <div className="Detail-Trailer">
                                                <iframe
                                                    src={trailerEmbedUrl}
                                                    title={`${movie.title} trailer`}
                                                    referrerPolicy="strict-origin-when-cross-origin"
                                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                                    allowFullScreen
                                                />
                                            </div>
                                        </section>
                                    )
                                }

                                {
                                    cast.length > 0 && (
                                        <section
                                            className="Detail-Section"
                                            aria-labelledby="cast-heading"
                                        >
                                            <div className="Detail-Section-Header">
                                                <div>
                                                    <span className="Eyebrow">Ensemble</span>
                                                    <h2 id="cast-heading">Top cast</h2>
                                                </div>

                                                <span className="Detail-Section-Count">
                                                    {Math.min(cast.length, 12)} featured
                                                </span>
                                            </div>

                                            <div className="Detail-Cast-Track">
                                                {
                                                    cast.slice(0, 12).map((member) => (
                                                        <Link
                                                            className="Detail-Cast-Card"
                                                            key={`${member.id}-${member.order}`}
                                                            to={`/person/${member.id}`}
                                                            state={personLinkState}
                                                        >
                                                            <span className="Detail-Cast-Photo">
                                                                {
                                                                    member.profile?.url ? (
                                                                        <img
                                                                            src={member.profile.url}
                                                                            alt=""
                                                                            loading="lazy"
                                                                        />
                                                                    ) : (
                                                                        <span className="Detail-Cast-Fallback">
                                                                            {getInitials(member.actor)}
                                                                        </span>
                                                                    )
                                                                }
                                                            </span>

                                                            <strong>{member.actor}</strong>
                                                            <span>{member.character || "Cast"}</span>
                                                        </Link>
                                                    ))
                                                }
                                            </div>
                                        </section>
                                    )
                                }

                                {
                                    (directors.length > 0 || keyCrew.length > 0) && (
                                        <section
                                            className="Detail-Section"
                                            aria-labelledby="crew-heading"
                                        >
                                            <div className="Detail-Section-Header">
                                                <div>
                                                    <span className="Eyebrow">Behind the camera</span>
                                                    <h2 id="crew-heading">Cast &amp; crew</h2>
                                                </div>
                                            </div>

                                            {
                                                directors.length > 0 && (
                                                    <div className="Detail-Crew-Group">
                                                        <h3>Directed by</h3>

                                                        <div className="Detail-Crew-Grid Detail-Crew-Grid--Directors">
                                                            {
                                                                directors.map((director, index) => {
                                                                    const content = (
                                                                        <>
                                                                            <span className="Detail-Crew-Photo">
                                                                                {
                                                                                    director.profile?.url ? (
                                                                                        <img
                                                                                            src={director.profile.url}
                                                                                            alt=""
                                                                                            loading="lazy"
                                                                                        />
                                                                                    ) : (
                                                                                        <span className="Detail-Crew-Fallback">
                                                                                            {getInitials(director.name)}
                                                                                        </span>
                                                                                    )
                                                                                }
                                                                            </span>

                                                                            <span className="Detail-Crew-Text">
                                                                                <small>Director</small>
                                                                                <strong>{director.name}</strong>
                                                                            </span>
                                                                        </>
                                                                    )

                                                                    return director.id ? (
                                                                        <Link
                                                                            className="Detail-Crew-Card"
                                                                            key={director.id}
                                                                            to={`/person/${director.id}`}
                                                                            state={personLinkState}
                                                                        >
                                                                            {content}
                                                                        </Link>
                                                                    ) : (
                                                                        <div
                                                                            className="Detail-Crew-Card"
                                                                            key={`${director.name}-${index}`}
                                                                        >
                                                                            {content}
                                                                        </div>
                                                                    )
                                                                })
                                                            }
                                                        </div>
                                                    </div>
                                                )
                                            }

                                            {
                                                keyCrew.length > 0 && (
                                                    <div className="Detail-Crew-Group">
                                                        <h3>Key crew</h3>

                                                        <div className="Detail-Crew-Grid">
                                                            {
                                                                keyCrew.map((member) => (
                                                                    <Link
                                                                        className="Detail-Crew-Card Detail-Crew-Card--Compact"
                                                                        key={member.id}
                                                                        to={`/person/${member.id}`}
                                                                        state={personLinkState}
                                                                    >
                                                                        <span className="Detail-Crew-Photo">
                                                                            {
                                                                                member.profile?.url ? (
                                                                                    <img
                                                                                        src={member.profile.url}
                                                                                        alt=""
                                                                                        loading="lazy"
                                                                                    />
                                                                                ) : (
                                                                                    <span className="Detail-Crew-Fallback">
                                                                                        {getInitials(member.name)}
                                                                                    </span>
                                                                                )
                                                                            }
                                                                        </span>

                                                                        <span className="Detail-Crew-Text">
                                                                            <small>{member.job || member.department || "Crew"}</small>
                                                                            <strong>{member.name}</strong>
                                                                        </span>
                                                                    </Link>
                                                                ))
                                                            }
                                                        </div>
                                                    </div>
                                                )
                                            }
                                        </section>
                                    )
                                }
                            </div>

                            <aside className="Detail-Sidebar" aria-label="Movie facts">
                                <section className="Detail-Facts">
                                    <h2>The details</h2>

                                    <dl>
                                        {releaseDate && (
                                            <div>
                                                <dt>Release date</dt>
                                                <dd>{releaseDate}</dd>
                                            </div>
                                        )}

                                        {runtime && (
                                            <div>
                                                <dt>Runtime</dt>
                                                <dd>{runtime}</dd>
                                            </div>
                                        )}

                                        {movie.status && (
                                            <div>
                                                <dt>Status</dt>
                                                <dd>{movie.status}</dd>
                                            </div>
                                        )}

                                        {
                                            movie.spokenLanguages?.length > 0 && (
                                                <div>
                                                    <dt>Languages</dt>
                                                    <dd>{movie.spokenLanguages.join(", ")}</dd>
                                                </div>
                                            )
                                        }

                                        {budget && (
                                            <div>
                                                <dt>Budget</dt>
                                                <dd>{budget}</dd>
                                            </div>
                                        )}

                                        {revenue && (
                                            <div>
                                                <dt>Box office</dt>
                                                <dd>{revenue}</dd>
                                            </div>
                                        )}

                                        {votes && (
                                            <div>
                                                <dt>TMDB votes</dt>
                                                <dd>{votes}</dd>
                                            </div>
                                        )}
                                    </dl>

                                    <a
                                        className="Detail-External-Link"
                                        href={relatedPath}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        View on TMDB
                                        <ExternalLinkIcon />
                                    </a>
                                </section>

                                {
                                    companies.length > 0 && (
                                        <section className="Detail-Side-Card">
                                            <h2>
                                                <BuildingIcon />
                                                Production
                                            </h2>

                                            <ul className="Detail-Companies">
                                                {
                                                    companies.slice(0, 6).map((company) => (
                                                        <li key={company.id}>
                                                            {
                                                                company.logo?.url ? (
                                                                    <img
                                                                        src={company.logo.url}
                                                                        alt=""
                                                                        loading="lazy"
                                                                    />
                                                                ) : (
                                                                    <span className="Detail-Company-Fallback" aria-hidden="true">
                                                                        {getInitials(company.name)}
                                                                    </span>
                                                                )
                                                            }
                                                            <span>{company.name}</span>
                                                        </li>
                                                    ))
                                                }
                                            </ul>
                                        </section>
                                    )
                                }

                                {
                                    movie.collection && (
                                        <section className="Detail-Collection">
                                            {
                                                movie.collection.backdrop?.url && (
                                                    <img
                                                        src={movie.collection.backdrop.url}
                                                        alt=""
                                                        loading="lazy"
                                                    />
                                                )
                                            }

                                            <div>
                                                <span>Part of the collection</span>
                                                <h2>{movie.collection.name}</h2>
                                                <a
                                                    href={`https://www.themoviedb.org/collection/${movie.collection.id}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    Explore on TMDB
                                                    <ExternalLinkIcon />
                                                </a>
                                            </div>
                                        </section>
                                    )
                                }
                            </aside>
                        </div>

                        {
                            relatedMovies.length > 0 && (
                                <section
                                    className="Detail-Section Detail-Related"
                                    aria-labelledby="related-heading"
                                >
                                    <div className="Detail-Section-Header">
                                        <div>
                                            <span className="Eyebrow">Keep exploring</span>
                                            <h2 id="related-heading">More like this</h2>
                                        </div>

                                        <Link to="/movies" className="Movie-Row-ViewAll">
                                            Browse all
                                            <ArrowRightIcon />
                                        </Link>
                                    </div>

                                    <div className="Movie-Grid">
                                        {
                                            relatedMovies.map((relatedMovie) => (
                                                <MovieCard
                                                    key={relatedMovie.id}
                                                    movie={relatedMovie}
                                                />
                                            ))
                                        }
                                    </div>
                                </section>
                            )
                        }
                    </div>
                </article>
            </main>

            <SiteFooter />
        </div>
    )
}

export default MovieDisplay
