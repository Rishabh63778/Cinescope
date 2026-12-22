import { useEffect, useMemo, useState } from "react"
import { Link, useLocation, useParams } from "react-router-dom"
import api from "../api/axios.js"
import EpisodeCard from "../components/EpisodeCard.jsx"
import FavouriteButton from "../components/FavouriteButton.jsx"
import WatchButton from "../components/WatchButton.jsx"
import Navbar from "../components/Navbar.jsx"
import SeasonSelector from "../components/SeasonSelector.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import TvShowGrid from "../components/TvShowGrid.jsx"
import WhereToWatch from "../components/WhereToWatch.jsx"
import {
    ArrowRightIcon,
    BuildingIcon,
    CalendarIcon,
    ExternalLinkIcon,
    PlayIcon,
    StarIcon,
    TvIcon
} from "../components/Icons.jsx"
import getInitials from "../utils/initials.js"
import { createPersonLinkState } from "../utils/personNavigation.js"
import { buildYouTubeEmbedUrl, resolveTrailerVideo } from "../utils/youtube.js"
import "../styles/MovieDisplay.css"
import "../styles/TvDisplay.css"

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

function TvDetailSkeleton() {
    return (
        <div className="Movie-Detail-Skeleton" aria-label="Loading TV show details">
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

function CreatorCard({ creator, linkState }) {
    const content = (
        <>
            <span className="Detail-Crew-Photo">
                {
                    creator.profile?.url ? (
                        <img src={creator.profile.url} alt="" loading="lazy" />
                    ) : (
                        <span className="Detail-Crew-Fallback">
                            {getInitials(creator.name)}
                        </span>
                    )
                }
            </span>

            <span className="Detail-Crew-Text">
                <small>{creator.job || "Creator"}</small>
                <strong>{creator.name}</strong>
            </span>
        </>
    )

    return creator.id ? (
        <Link
            className="Detail-Crew-Card"
            to={`/person/${creator.id}`}
            state={linkState}
        >
            {content}
        </Link>
    ) : (
        <div className="Detail-Crew-Card">
            {content}
        </div>
    )
}

function TvDisplay() {
    const { id } = useParams()
    const location = useLocation()

    const [show, setShow] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [reloadToken, setReloadToken] = useState(0)

    const [selectedSeasonNumber, setSelectedSeasonNumber] = useState(null)
    const [season, setSeason] = useState(null)
    const [seasonLoading, setSeasonLoading] = useState(false)
    const [seasonError, setSeasonError] = useState("")
    const [seasonReloadToken, setSeasonReloadToken] = useState(0)

    useEffect(() => {
        let cancelled = false

        const fetchShow = async () => {
            setLoading(true)
            setError("")
            setShow(null)
            setSeason(null)
            setSeasonError("")
            setSelectedSeasonNumber(null)

            window.scrollTo(0, 0)

            try {
                const response = await api.get(`/tv/${id}`)

                if (cancelled) return

                const data = response.data.data
                const seasons = Array.isArray(data.seasons) ? data.seasons : []
                const preferredSeason = seasons.find(
                    (item) => item.seasonNumber > 0 && item.episodeCount > 0
                ) || seasons.find(
                    (item) => item.seasonNumber > 0
                ) || seasons[0] || null

                setShow(data)
                setSelectedSeasonNumber(preferredSeason?.seasonNumber ?? null)
            } catch (requestError) {
                if (cancelled) return

                setError(
                    requestError.response?.status === 404
                        ? "We couldn't find that TV show."
                        : requestError.response?.data?.message
                        || "Unable to load this TV show right now."
                )
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        fetchShow()

        return () => {
            cancelled = true
        }
    }, [id, reloadToken])

    useEffect(() => {
        if (!show?.id || selectedSeasonNumber === null) {
            return undefined
        }

        let cancelled = false
        const controller = new AbortController()

        const fetchSeason = async () => {
            setSeasonLoading(true)
            setSeasonError("")

            try {
                const response = await api.get(
                    `/tv/${show.id}/season/${selectedSeasonNumber}`,
                    { signal: controller.signal }
                )

                if (!cancelled) {
                    setSeason(response.data.data)
                }
            } catch (requestError) {
                if (cancelled) return

                if (
                    requestError.code === "ERR_CANCELED"
                    || requestError.name === "CanceledError"
                ) {
                    return
                }

                setSeason(null)
                setSeasonError(
                    requestError.response?.status === 404
                        ? "This season could not be found."
                        : requestError.response?.data?.message
                        || "Unable to load this season right now."
                )
            } finally {
                if (!cancelled) {
                    setSeasonLoading(false)
                }
            }
        }

        fetchSeason()

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [seasonReloadToken, selectedSeasonNumber, show?.id])

    const relatedShows = useMemo(() => {
        if (!show) return []

        const seen = new Set()
        const combined = [
            ...(show.similar || []),
            ...(show.recommendations || [])
        ]

        return combined.filter((item) => {
            if (!item?.id || seen.has(item.id) || item.id === show.id) {
                return false
            }

            seen.add(item.id)
            return true
        }).slice(0, 12)
    }, [show])

    const creators = show?.crew?.creatorsDetailed || show?.createdBy || []
    const directors = show?.crew?.directorsDetailed || []
    const keyCrew = show?.crew?.keyCrew || []
    const cast = show?.cast || []
    const networks = show?.networks || []
    const companies = show?.productionCompanies || []
    const seasons = show?.seasons || []
    const seasonCount = show?.seasonCount || show?.number_of_seasons || seasons.length
    const episodeCount = show?.number_of_episodes || show?.numberOfEpisodes || 0

    if (loading) {
        return (
            <div className="Movie-Detail">
                <Navbar />

                <main id="main-content">
                    <TvDetailSkeleton />
                </main>

                <SiteFooter />
            </div>
        )
    }

    if (error || !show) {
        return (
            <div className="Movie-Detail">
                <Navbar />

                <main id="main-content" className="Detail-State-Main">
                    <div className="State-Card State-Card--error">
                        <span className="State-Icon">
                            <TvIcon />
                        </span>
                        <h1>{error || "TV show not found"}</h1>
                        <p>
                            The series you are looking for may have moved, or the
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
                            <Link to="/tv" className="Button Button--ghost">
                                Browse TV shows
                            </Link>
                        </div>
                    </div>
                </main>

                <SiteFooter />
            </div>
        )
    }

    const rating = Number(show.rating)
    const hasRating = Number.isFinite(rating) && rating > 0
    const firstAirDate = formatDate(show.firstAirDate || show.releaseDate)
    const lastAirDate = formatDate(show.lastAirDate)
    const votes = formatVotes(show.voteCount)
    const imdbPath = show.externalIds?.imdbId
        ? `https://www.imdb.com/title/${show.externalIds.imdbId}/`
        : null
    const nextEpisode = show.nextEpisodeToAir
    const nextEpisodeDate = formatDate(nextEpisode?.airDate)
    const isEnded = ["Ended", "Canceled", "Cancelled"].includes(show.status)
    const trailer = resolveTrailerVideo(show)
    const trailerEmbedUrl = buildYouTubeEmbedUrl(trailer?.key)
    const personLinkState = createPersonLinkState(location, "tv", show.title)

    return (
        <div className="Movie-Detail Tv-Detail">
            <Navbar />

            <main id="main-content">
                <article>
                    <header className="Detail-Hero">
                        {
                            show.backdrop?.url && (
                                <div className="Detail-Hero-Backdrop" aria-hidden="true">
                                    <img src={show.backdrop.url} alt="" />
                                </div>
                            )
                        }

                        <div className="Detail-Hero-Shade" aria-hidden="true" />

                        <div className="Detail-Container">
                            <nav className="Breadcrumb Detail-Breadcrumb" aria-label="Breadcrumb">
                                <Link to="/home">Home</Link>
                                <span aria-hidden="true">/</span>
                                <Link to="/tv">TV</Link>
                                <span aria-hidden="true">/</span>
                                <span aria-current="page">{show.title}</span>
                            </nav>

                            <div className="Detail-Hero-Grid">
                                <div className="Detail-Poster-Wrap">
                                    <div className="Detail-Poster">
                                        {
                                            show.poster?.url ? (
                                                <img
                                                    src={show.poster.url}
                                                    alt={`${show.title} poster`}
                                                />
                                            ) : (
                                                <div className="Detail-Poster-Fallback">
                                                    <TvIcon />
                                                    <span>{show.title}</span>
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
                                        <TvIcon />
                                        {show.showType
                                            ? `${show.showType} series`
                                            : "TV series"}
                                        {show.status ? ` · ${show.status}` : ""}
                                    </span>

                                    <h1>{show.title}</h1>

                                    {
                                        show.tagline && (
                                            <p className="Detail-Tagline">
                                                “{show.tagline}”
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

                                        {firstAirDate && <span>{firstAirDate}</span>}

                                        {
                                            seasonCount > 0 && (
                                                <span>
                                                    {seasonCount} {seasonCount === 1 ? "season" : "seasons"}
                                                </span>
                                            )
                                        }

                                        {
                                            episodeCount > 0 && (
                                                <span>
                                                    {episodeCount} {episodeCount === 1 ? "episode" : "episodes"}
                                                </span>
                                            )
                                        }
                                    </div>

                                    {
                                        show.genres?.length > 0 && (
                                            <div className="Detail-Genres">
                                                {
                                                    show.genres.map((genre) => (
                                                        <Link
                                                            key={genre.id}
                                                            to={`/tv/genre/${genre.id}`}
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
                                        {show.description}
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
                                            movieId={show.id}
                                            mediaType="tv"
                                            title={show.title}
                                            variant="hero"
                                            className="Detail-Action"
                                        />

                                        <WatchButton
                                            mediaId={show.id}
                                            mediaType="tv"
                                            title={show.title}
                                            posterUrl={show.poster?.url}
                                            releaseDate={show.firstAirDate || show.releaseDate}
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
                                            show.homepage && (
                                                <a
                                                    href={show.homepage}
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
                                                    title={`${show.title} trailer`}
                                                    referrerPolicy="strict-origin-when-cross-origin"
                                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                                    allowFullScreen
                                                />
                                            </div>
                                        </section>
                                    )
                                }

                                <WhereToWatch
                                    mediaType="tv"
                                    mediaId={show.id}
                                    title={show.title}
                                />

                                {
                                    seasons.length > 0 && (
                                        <section
                                            className="Detail-Section Tv-Seasons"
                                            aria-labelledby="seasons-heading"
                                        >
                                            <div className="Detail-Section-Header">
                                                <div>
                                                    <span className="Eyebrow">Episode guide</span>
                                                    <h2 id="seasons-heading">Seasons &amp; episodes</h2>
                                                </div>

                                                <span className="Detail-Section-Count">
                                                    {seasonCount} {seasonCount === 1 ? "season" : "seasons"}
                                                </span>
                                            </div>

                                            <SeasonSelector
                                                seasons={seasons}
                                                activeSeasonNumber={selectedSeasonNumber}
                                                onChange={setSelectedSeasonNumber}
                                                loading={seasonLoading}
                                            />

                                            {
                                                seasonLoading ? (
                                                    <div className="Tv-Season-Loading" aria-hidden="true">
                                                        {
                                                            Array.from({ length: 3 }).map((_, index) => (
                                                                <div className="Skeleton-Block Tv-Season-Skeleton" key={index} />
                                                            ))
                                                        }
                                                    </div>
                                                ) : seasonError ? (
                                                    <div className="Movie-Row-Error" role="alert">
                                                        <div>
                                                            <strong>This season is taking a moment.</strong>
                                                            <p>{seasonError}</p>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => setSeasonReloadToken((current) => current + 1)}
                                                        >
                                                            Try again
                                                        </button>
                                                    </div>
                                                ) : season ? (
                                                    <div className="Tv-Season-Panel">
                                                        <div className="Tv-Season-Intro">
                                                            <div>
                                                                <span className="Eyebrow">
                                                                    {season.seasonNumber === 0
                                                                        ? "Specials"
                                                                        : "Season overview"}
                                                                </span>
                                                                <h3>{season.name}</h3>
                                                            </div>

                                                            <div className="Tv-Season-Facts">
                                                                {
                                                                    Number(season.rating) > 0 && (
                                                                        <span className="Tv-Season-Rating">
                                                                            <StarIcon />
                                                                            {Number(season.rating).toFixed(1)}
                                                                        </span>
                                                                    )
                                                                }

                                                                <span>
                                                                    {season.episodeCount} episodes
                                                                </span>

                                                                {
                                                                    season.year && (
                                                                        <span>{season.year}</span>
                                                                    )
                                                                }
                                                            </div>
                                                        </div>

                                                        {
                                                            season.overview && (
                                                                <p className="Tv-Season-Overview">
                                                                    {season.overview}
                                                                </p>
                                                            )
                                                        }

                                                        {
                                                            season.episodes?.length > 0 ? (
                                                                <div className="Tv-Episode-List">
                                                                    {
                                                                        season.episodes.map((episode) => (
                                                                            <EpisodeCard
                                                                                key={episode.id || `${episode.seasonNumber}-${episode.episodeNumber}`}
                                                                                episode={episode}
                                                                            />
                                                                        ))
                                                                    }
                                                                </div>
                                                            ) : (
                                                                <p className="Tv-Season-Empty">
                                                                    No episodes have been listed for this season yet.
                                                                </p>
                                                            )
                                                        }
                                                    </div>
                                                ) : null
                                            }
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
                                                    cast.slice(0, 12).map((member, index) => (
                                                        <Link
                                                            className="Detail-Cast-Card"
                                                            key={`${member.id}-${member.order ?? index}`}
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
                                                                            {getInitials(member.actor || member.name)}
                                                                        </span>
                                                                    )
                                                                }
                                                            </span>

                                                            <strong>{member.actor || member.name}</strong>
                                                            <span>
                                                                {
                                                                    member.character
                                                                    || (member.episodeCount
                                                                        ? `${member.episodeCount} episodes`
                                                                        : "Cast")
                                                                }
                                                            </span>
                                                        </Link>
                                                    ))
                                                }
                                            </div>
                                        </section>
                                    )
                                }

                                {
                                    (creators.length > 0 || directors.length > 0 || keyCrew.length > 0) && (
                                        <section
                                            className="Detail-Section"
                                            aria-labelledby="crew-heading"
                                        >
                                            <div className="Detail-Section-Header">
                                                <div>
                                                    <span className="Eyebrow">Behind the series</span>
                                                    <h2 id="crew-heading">Cast &amp; crew</h2>
                                                </div>
                                            </div>

                                            {
                                                creators.length > 0 && (
                                                    <div className="Detail-Crew-Group">
                                                        <h3>Created by</h3>

                                                        <div className="Detail-Crew-Grid Detail-Crew-Grid--Directors">
                                                            {
                                                                creators.map((creator, index) => (
                                                                    <CreatorCard
                                                                        key={`${creator.id || creator.name}-${index}`}
                                                                        creator={creator}
                                                                        linkState={personLinkState}
                                                                    />
                                                                ))
                                                            }
                                                        </div>
                                                    </div>
                                                )
                                            }

                                            {
                                                directors.length > 0 && (
                                                    <div className="Detail-Crew-Group">
                                                        <h3>Directed by</h3>

                                                        <div className="Detail-Crew-Grid">
                                                            {
                                                                directors.map((director) => (
                                                                    <CreatorCard
                                                                        key={director.id}
                                                                        creator={director}
                                                                        linkState={personLinkState}
                                                                    />
                                                                ))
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
                                                                keyCrew.map((member, index) => (
                                                                    <Link
                                                                        className="Detail-Crew-Card Detail-Crew-Card--Compact"
                                                                        key={`${member.id}-${member.creditJob || index}`}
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

                            <aside className="Detail-Sidebar" aria-label="TV show facts">
                                <section className="Detail-Facts">
                                    <h2>The details</h2>

                                    <dl>
                                        {firstAirDate && (
                                            <div>
                                                <dt>First aired</dt>
                                                <dd>{firstAirDate}</dd>
                                            </div>
                                        )}

                                        {lastAirDate && (
                                            <div>
                                                <dt>Last aired</dt>
                                                <dd>{lastAirDate}</dd>
                                            </div>
                                        )}

                                        {show.status && (
                                            <div>
                                                <dt>Status</dt>
                                                <dd>{show.status}</dd>
                                            </div>
                                        )}

                                        {show.showType && (
                                            <div>
                                                <dt>Type</dt>
                                                <dd>{show.showType}</dd>
                                            </div>
                                        )}

                                        {seasonCount > 0 && (
                                            <div>
                                                <dt>Seasons</dt>
                                                <dd>{seasonCount}</dd>
                                            </div>
                                        )}

                                        {episodeCount > 0 && (
                                            <div>
                                                <dt>Episodes</dt>
                                                <dd>{episodeCount}</dd>
                                            </div>
                                        )}

                                        {
                                            show.spokenLanguages?.length > 0 && (
                                                <div>
                                                    <dt>Languages</dt>
                                                    <dd>{show.spokenLanguages.join(", ")}</dd>
                                                </div>
                                            )
                                        }

                                        {
                                            show.originCountry?.length > 0 && (
                                                <div>
                                                    <dt>Country</dt>
                                                    <dd>{show.originCountry.join(", ")}</dd>
                                                </div>
                                            )
                                        }

                                        {votes && (
                                            <div>
                                                <dt>TMDB votes</dt>
                                                <dd>{votes}</dd>
                                            </div>
                                        )}
                                    </dl>

                                    <a
                                        className="Detail-External-Link"
                                        href={`https://www.themoviedb.org/tv/${show.id}`}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        View on TMDB
                                        <ExternalLinkIcon />
                                    </a>
                                </section>

                                {
                                    nextEpisode && (
                                        <section className="Detail-Side-Card Tv-Next-Episode">
                                            <h2>
                                                <CalendarIcon />
                                                Next episode
                                            </h2>

                                            <div className="Tv-Next-Episode-Info">
                                                <span className="Tv-Next-Episode-Date">
                                                    {nextEpisodeDate || "Date TBA"}
                                                </span>

                                                <strong>{nextEpisode.name}</strong>

                                                <span>
                                                    {
                                                        Number.isFinite(Number(nextEpisode.seasonNumber))
                                                            ? `Season ${nextEpisode.seasonNumber}`
                                                            : "Upcoming"
                                                    }
                                                    {
                                                        Number.isFinite(Number(nextEpisode.episodeNumber))
                                                            ? ` · Episode ${nextEpisode.episodeNumber}`
                                                            : ""
                                                    }
                                                </span>
                                            </div>
                                        </section>
                                    )
                                }

                                {
                                    !nextEpisode && isEnded && (
                                        <section className="Detail-Side-Card Tv-Next-Episode">
                                            <h2>
                                                <TvIcon />
                                                Series completed
                                            </h2>

                                            <p className="Tv-Series-Note">
                                                This series has finished its run, so no new
                                                episodes are scheduled.
                                            </p>
                                        </section>
                                    )
                                }

                                {
                                    networks.length > 0 && (
                                        <section className="Detail-Side-Card">
                                            <h2>
                                                <TvIcon />
                                                Networks
                                            </h2>

                                            <ul className="Detail-Companies Tv-Networks">
                                                {
                                                    networks.map((network) => (
                                                        <li key={network.id}>
                                                            {
                                                                network.logo?.url ? (
                                                                    <img
                                                                        src={network.logo.url}
                                                                        alt=""
                                                                        loading="lazy"
                                                                    />
                                                                ) : (
                                                                    <span className="Detail-Company-Fallback" aria-hidden="true">
                                                                        {getInitials(network.name)}
                                                                    </span>
                                                                )
                                                            }
                                                            <span>{network.name}</span>
                                                        </li>
                                                    ))
                                                }
                                            </ul>
                                        </section>
                                    )
                                }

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
                            </aside>
                        </div>

                        {
                            relatedShows.length > 0 && (
                                <section
                                    className="Detail-Section Detail-Related"
                                    aria-labelledby="related-heading"
                                >
                                    <div className="Detail-Section-Header">
                                        <div>
                                            <span className="Eyebrow">Keep exploring</span>
                                            <h2 id="related-heading">More like this</h2>
                                        </div>

                                        <Link to="/tv" className="Movie-Row-ViewAll">
                                            Browse all TV
                                            <ArrowRightIcon />
                                        </Link>
                                    </div>

                                    <TvShowGrid shows={relatedShows} />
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

export default TvDisplay
