import { useEffect, useMemo, useState } from "react"
import { Link, useLocation, useNavigate, useParams } from "react-router-dom"
import api from "../api/axios.js"
import FilmographyCard from "../components/FilmographyCard.jsx"
import Navbar from "../components/Navbar.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import {
    ArrowLeftIcon,
    CalendarIcon,
    ChevronDownIcon,
    ExternalLinkIcon,
    GlobeIcon,
    SparkleIcon,
    UserIcon
} from "../components/Icons.jsx"
import getInitials from "../utils/initials.js"
import { getPersonBackTarget } from "../utils/personNavigation.js"
import "../styles/Person.css"

const CATEGORIES = [
    { key: "acting", label: "Acting" },
    { key: "directing", label: "Directing" },
    { key: "writing", label: "Writing" },
    { key: "production", label: "Production" }
]

const FILMOGRAPHY_INITIAL = 18
const FILMOGRAPHY_STEP = 18

const MEDIA_FILTERS = [
    { key: "all", label: "All" },
    { key: "movie", label: "Movies" },
    { key: "tv", label: "TV" }
]

const EXTERNAL_LABELS = {
    imdb: "IMDb",
    wikidata: "Wikidata",
    instagram: "Instagram",
    twitter: "Twitter / X",
    facebook: "Facebook",
    tiktok: "TikTok",
    youtube: "YouTube"
}

const formatDate = (value) => {
    if (!value) return "Not available"

    const date = new Date(
        value.length === 10 ? `${value}T00:00:00Z` : value
    )

    if (Number.isNaN(date.getTime())) return value

    return new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC"
    }).format(date)
}

function PersonSkeleton() {
    return (
        <div
            className="Person-Skeleton"
            role="status"
            aria-label="Loading person profile"
        >
            <div className="Person-Skeleton-Hero">
                <div className="Skeleton-Block Person-Skeleton-Photo" />

                <div className="Person-Skeleton-Identity">
                    <div className="Skeleton-Block Person-Skeleton-Line Person-Skeleton-Line--Short" />
                    <div className="Skeleton-Block Person-Skeleton-Line Person-Skeleton-Line--Title" />
                    <div className="Skeleton-Block Person-Skeleton-Line" />
                    <div className="Skeleton-Block Person-Skeleton-Line Person-Skeleton-Line--Medium" />
                    <div className="Person-Skeleton-Chips">
                        <div className="Skeleton-Block Person-Skeleton-Chip" />
                        <div className="Skeleton-Block Person-Skeleton-Chip" />
                        <div className="Skeleton-Block Person-Skeleton-Chip" />
                    </div>
                </div>
            </div>

            <div className="Person-Skeleton-Content">
                <div className="Person-Skeleton-Column">
                    <div className="Skeleton-Block Person-Skeleton-Section" />
                    <div className="Skeleton-Block Person-Skeleton-Section Person-Skeleton-Section--Tall" />
                </div>

                <div className="Person-Skeleton-Aside">
                    <div className="Skeleton-Block Person-Skeleton-Section Person-Skeleton-Section--Short" />
                    <div className="Skeleton-Block Person-Skeleton-Section" />
                </div>
            </div>
        </div>
    )
}

function Person() {
    const { id } = useParams()
    const navigate = useNavigate()
    const location = useLocation()

    const backTarget = getPersonBackTarget(location.state)
    const hasHistory = location.key !== "default"
    const backLabel = backTarget?.label
        || (hasHistory ? "Back to previous page" : "Back to home")
    const backDescription = backTarget?.description
        || (hasHistory ? "Go back to the previous page" : "Go to the home page")

    const handleBack = () => {
        if (backTarget) {
            navigate(backTarget.to)
            return
        }

        if (hasHistory) {
            navigate(-1)
            return
        }

        navigate("/home", { replace: true })
    }

    const [person, setPerson] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [reloadToken, setReloadToken] = useState(0)

    const [awards, setAwards] = useState(null)
    const [awardsLoading, setAwardsLoading] = useState(false)
    const [awardsError, setAwardsError] = useState("")

    const [bioExpanded, setBioExpanded] = useState(false)
    const [activeCategory, setActiveCategory] = useState("acting")
    const [mediaFilter, setMediaFilter] = useState("all")
    const [visibleCredits, setVisibleCredits] = useState(FILMOGRAPHY_INITIAL)

    useEffect(() => {
        let cancelled = false

        const fetchPerson = async () => {
            setLoading(true)
            setError("")
            setPerson(null)
            setAwards(null)
            setAwardsError("")
            setAwardsLoading(false)
            setBioExpanded(false)
            setActiveCategory("acting")
            setMediaFilter("all")
            setVisibleCredits(FILMOGRAPHY_INITIAL)

            window.scrollTo(0, 0)

            try {
                const response = await api.get(`/people/${id}`)

                if (cancelled) return

                const data = response.data.data
                setPerson(data)
                setLoading(false)

                const preferredCategory = CATEGORIES.find(
                    (category) => data.filmography?.[category.key]?.length > 0
                )

                if (preferredCategory) {
                    setActiveCategory(preferredCategory.key)
                }

                if (data.externalIds?.wikidataId) {
                    setAwardsLoading(true)

                    try {
                        const awardsResponse = await api.get(`/people/${id}/awards`)

                        if (!cancelled) {
                            setAwards(awardsResponse.data.data)
                        }
                    } catch (awardsRequestError) {
                        if (!cancelled) {
                            setAwardsError(
                                awardsRequestError.response?.data?.message
                                || "Unable to load verified awards data right now."
                            )
                        }
                    } finally {
                        if (!cancelled) setAwardsLoading(false)
                    }
                } else {
                    setAwards({
                        available: false,
                        awards: [],
                        nominations: [],
                        reason: "This person has no linked Wikidata profile, so verified awards data is unavailable."
                    })
                }
            } catch (requestError) {
                if (cancelled) return

                setError(
                    requestError.response?.status === 404
                        ? "Person not found"
                        : requestError.response?.data?.message
                        || "Unable to load this person right now."
                )
                setLoading(false)
            }
        }

        fetchPerson()

        return () => {
            cancelled = true
        }
    }, [id, reloadToken])

    const externalLinks = useMemo(() => {
        if (!person) return []

        const links = person.externalIds?.links || {}
        const items = Object.entries(EXTERNAL_LABELS)
            .filter(([key]) => links[key])
            .map(([key, label]) => ({
                key,
                label,
                url: links[key]
            }))

        if (person.homepage) {
            items.unshift({
                key: "homepage",
                label: "Official site",
                url: person.homepage
            })
        }

        return items
    }, [person])

    const counts = person?.filmography?.counts || {}
    const matchesMediaFilter = (credit) => (
        mediaFilter === "all"
        || (credit.mediaType || credit.type || "movie") === mediaFilter
    )
    const filterCredits = (credits) => (
        (credits || []).filter(matchesMediaFilter)
    )
    const activeCredits = filterCredits(person?.filmography?.[activeCategory])
    const visibleActiveCredits = activeCredits.slice(0, visibleCredits)
    const remainingCredits = Math.max(0, activeCredits.length - visibleCredits)
    const activeLabel = CATEGORIES.find(
        (category) => category.key === activeCategory
    )?.label || "Filmography"

    const selectCategory = (categoryKey) => {
        setActiveCategory(categoryKey)
        setVisibleCredits(FILMOGRAPHY_INITIAL)
    }

    const selectMediaFilter = (filterKey) => {
        setMediaFilter(filterKey)
        setVisibleCredits(FILMOGRAPHY_INITIAL)
    }

    const getCategoryCount = (categoryKey) => (
        filterCredits(person?.filmography?.[categoryKey]).length
    )

    const renderAwards = () => {
        if (awardsLoading) {
            return (
                <div className="Person-Awards-Skeleton" aria-hidden="true">
                    <div className="Skeleton-Block Person-Awards-Skeleton-Line" />
                    <div className="Skeleton-Block Person-Awards-Skeleton-Line Person-Awards-Skeleton-Line--Short" />
                    <div className="Skeleton-Block Person-Awards-Skeleton-Line Person-Awards-Skeleton-Line--Medium" />
                </div>
            )
        }

        if (awardsError) {
            return (
                <div className="Person-Awards-Unavailable">
                    <p>{awardsError}</p>
                    <p className="Person-Awards-Note">
                        TMDB does not provide an awards database. We only show
                        verified records when a reliable source is available.
                    </p>
                </div>
            )
        }

        if (!awards?.available) {
            return (
                <div className="Person-Awards-Unavailable">
                    <p>
                        {awards?.reason
                            || "Verified awards and nominations data is not available for this person."}
                    </p>
                    <p className="Person-Awards-Note">
                        TMDB does not provide an awards database. We only display
                        verified records from Wikidata when they are available.
                    </p>
                </div>
            )
        }

        const awardItems = awards.awards || []
        const nominationItems = awards.nominations || []

        if (awardItems.length === 0 && nominationItems.length === 0) {
            return (
                <div className="Person-Awards-Unavailable">
                    <p>No verified awards or nominations are recorded for this person.</p>
                    <p className="Person-Awards-Note">
                        Records are checked against Wikidata. TMDB does not provide
                        an awards database.
                    </p>
                </div>
            )
        }

        return (
            <>
                <p className="Person-Awards-Note">
                    Verified records from{" "}
                    <a
                        href={awards.sourceUrl || "https://www.wikidata.org"}
                        target="_blank"
                        rel="noreferrer"
                    >
                        Wikidata
                    </a>
                    . TMDB does not provide an awards database.
                </p>

                <div className="Person-Awards-Groups">
                    {
                        awardItems.length > 0 && (
                            <div className="Person-Awards-Group">
                                <h3>
                                    Awards received
                                    <span>{awardItems.length}</span>
                                </h3>

                                <ul>
                                    {
                                        awardItems.map((item) => (
                                            <li key={`award-${item.name}`}>
                                                <span className="Person-Award-Name">
                                                    {item.name}
                                                </span>

                                                {
                                                    item.years?.length > 0 && (
                                                        <span className="Person-Award-Year">
                                                            {item.years.join(", ")}
                                                        </span>
                                                    )
                                                }
                                            </li>
                                        ))
                                    }
                                </ul>
                            </div>
                        )
                    }

                    {
                        nominationItems.length > 0 && (
                            <div className="Person-Awards-Group">
                                <h3>
                                    Nominations
                                    <span>{nominationItems.length}</span>
                                </h3>

                                <ul>
                                    {
                                        nominationItems.map((item) => (
                                            <li key={`nomination-${item.name}`}>
                                                <span className="Person-Award-Name">
                                                    {item.name}
                                                </span>

                                                {
                                                    item.years?.length > 0 && (
                                                        <span className="Person-Award-Year">
                                                            {item.years.join(", ")}
                                                        </span>
                                                    )
                                                }
                                            </li>
                                        ))
                                    }
                                </ul>
                            </div>
                        )
                    }
                </div>
            </>
        )
    }

    if (loading) {
        return (
            <div className="Person-Page">
                <Navbar />

                <main id="main-content" className="Person-Main">
                    <button
                        type="button"
                        className="Button Button--ghost Button--sm Person-Back"
                        onClick={handleBack}
                        aria-label={backDescription}
                    >
                        <ArrowLeftIcon />
                        {backLabel}
                    </button>

                    <PersonSkeleton />
                </main>

                <SiteFooter />
            </div>
        )
    }

    if (error || !person) {
        return (
            <div className="Person-Page">
                <Navbar />

                <main id="main-content" className="Person-Main">
                    <button
                        type="button"
                        className="Button Button--ghost Button--sm Person-Back"
                        onClick={handleBack}
                        aria-label={backDescription}
                    >
                        <ArrowLeftIcon />
                        {backLabel}
                    </button>

                    <div className="State-Card State-Card--error Person-State">
                        <span className="State-Icon">
                            <UserIcon />
                        </span>

                        <h1>{error || "Person not found"}</h1>
                        <p>
                            The profile you are looking for could not be loaded.
                            It may have been removed, or the link may be incorrect.
                        </p>

                        <div className="Person-State-Actions">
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

    return (
        <div className="Person-Page">
            <Navbar />

            <main id="main-content" className="Person-Main">
                <button
                    type="button"
                    className="Button Button--ghost Button--sm Person-Back"
                    onClick={handleBack}
                    aria-label={backDescription}
                >
                    <ArrowLeftIcon />
                    {backLabel}
                </button>

                <section className="Person-Hero" aria-labelledby="person-name">
                    <div className="Person-Photo-Wrap">
                        {
                            person.profile?.url ? (
                                <img
                                    className="Person-Photo"
                                    src={person.profile.url}
                                    alt={person.name}
                                />
                            ) : (
                                <div className="Person-Photo Person-Photo-Fallback">
                                    {getInitials(person.name)}
                                </div>
                            )
                        }
                    </div>

                    <div className="Person-Identity">
                        <span className="Eyebrow">
                            {person.knownForDepartment || "Film & Television"}
                        </span>

                        <h1 id="person-name">{person.name}</h1>

                        <div className="Person-Meta">
                            {
                                person.birthday && (
                                    <span className="Person-Meta-Item">
                                        <CalendarIcon />
                                        Born {formatDate(person.birthday)}
                                    </span>
                                )
                            }

                            {
                                person.placeOfBirth && (
                                    <span className="Person-Meta-Item">
                                        <GlobeIcon />
                                        {person.placeOfBirth}
                                    </span>
                                )
                            }

                            {
                                person.deathday && (
                                    <span className="Person-Meta-Item">
                                        Died {formatDate(person.deathday)}
                                    </span>
                                )
                            }
                        </div>

                        {
                            person.alsoKnownAs?.length > 0 && (
                                <p className="Person-AlsoKnownAs">
                                    Also known as: {person.alsoKnownAs.slice(0, 4).join(", ")}
                                </p>
                            )
                        }

                        {
                            person.knownFor?.length > 0 && (
                                <div className="Person-KnownFor">
                                    <span className="Person-KnownFor-Label">
                                        Known for
                                    </span>

                                    <div className="Person-KnownFor-List">
                                        {
                                            person.knownFor.slice(0, 5).map((credit) => {
                                                const mediaType = credit.mediaType || credit.type || "movie"

                                                return (
                                                    <button
                                                        key={`${mediaType}-${credit.id}`}
                                                        type="button"
                                                        className="Person-KnownFor-Chip"
                                                        onClick={() => navigate(
                                                            mediaType === "tv"
                                                                ? `/tv/${credit.id}`
                                                                : `/movie/${credit.id}`
                                                        )}
                                                    >
                                                        {credit.title}
                                                        {credit.year ? ` (${credit.year})` : ""}
                                                        <span className="Person-KnownFor-Type">
                                                            {mediaType === "tv" ? "TV" : "Film"}
                                                        </span>
                                                    </button>
                                                )
                                            })
                                        }
                                    </div>
                                </div>
                            )
                        }

                        {
                            externalLinks.length > 0 && (
                                <div className="Person-Links">
                                    {
                                        externalLinks.map((link) => (
                                            <a
                                                key={link.key}
                                                className="Person-Link"
                                                href={link.url}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                {link.label}
                                                <ExternalLinkIcon />
                                            </a>
                                        ))
                                    }
                                </div>
                            )
                        }
                    </div>
                </section>

                <div className="Person-Content">
                    <div className="Person-Primary">
                        <section className="Person-Section">
                            <h2>Biography</h2>

                            {
                                person.biography ? (
                                    <>
                                        <p
                                            className={
                                                bioExpanded
                                                    ? "Person-Bio-Text Person-Bio-Text--Expanded"
                                                    : "Person-Bio-Text"
                                            }
                                        >
                                            {person.biography}
                                        </p>

                                        {
                                            person.biography.length > 280 && (
                                                <button
                                                    type="button"
                                                    className="Person-Bio-Toggle"
                                                    onClick={() => setBioExpanded((current) => !current)}
                                                    aria-expanded={bioExpanded}
                                                >
                                                    {bioExpanded ? "Show less" : "Read more"}
                                                </button>
                                            )
                                        }
                                    </>
                                ) : (
                                    <p className="Person-Empty">
                                        No biography is available for this person yet.
                                    </p>
                                )
                            }
                        </section>

                        <section className="Person-Section">
                            <div className="Person-Section-Header">
                                <h2>Filmography</h2>
                                <span className="Badge">{counts.total || 0} credits</span>
                            </div>

                            <p className="Person-Filmography-Split">
                                {counts.movies || 0} movie credits · {counts.tv || 0} TV credits
                            </p>

                            <div
                                className="Person-Filmography-Tabs"
                                role="tablist"
                                aria-label="Filmography categories"
                            >
                                {
                                    CATEGORIES.map((category) => (
                                        <button
                                            key={category.key}
                                            type="button"
                                            role="tab"
                                            id={`filmography-tab-${category.key}`}
                                            aria-selected={activeCategory === category.key}
                                            aria-controls="filmography-panel"
                                            className={
                                                activeCategory === category.key
                                                    ? "Person-Filmography-Tab Person-Filmography-Tab--Active"
                                                    : "Person-Filmography-Tab"
                                            }
                                            onClick={() => selectCategory(category.key)}
                                        >
                                            {category.label}
                                            <span>{getCategoryCount(category.key)}</span>
                                        </button>
                                    ))
                                }
                            </div>

                            <div
                                className="Person-Media-Filter"
                                role="group"
                                aria-label="Filter filmography by media type"
                            >
                                {
                                    MEDIA_FILTERS.map((filter) => (
                                        <button
                                            key={filter.key}
                                            type="button"
                                            className={
                                                mediaFilter === filter.key
                                                    ? "Person-Media-Filter-Button is-active"
                                                    : "Person-Media-Filter-Button"
                                            }
                                            aria-pressed={mediaFilter === filter.key}
                                            onClick={() => selectMediaFilter(filter.key)}
                                        >
                                            {filter.label}
                                        </button>
                                    ))
                                }
                            </div>

                            <div
                                id="filmography-panel"
                                role="tabpanel"
                                aria-labelledby={`filmography-tab-${activeCategory}`}
                                className="Person-Filmography-Panel"
                            >
                                {
                                    activeCredits.length > 0 ? (
                                        <>
                                            <div className="Filmography-Grid">
                                                {
                                                    visibleActiveCredits.map((credit) => (
                                                        <FilmographyCard
                                                            key={`${activeCategory}-${credit.mediaType || credit.type || "movie"}-${credit.id}`}
                                                            credit={credit}
                                                        />
                                                    ))
                                                }
                                            </div>

                                            {
                                                remainingCredits > 0 && (
                                                    <div className="Person-Filmography-More">
                                                        <p className="Person-Filmography-Count">
                                                            Showing {visibleActiveCredits.length} of{" "}
                                                            {activeCredits.length}{" "}
                                                            {activeLabel.toLowerCase()} credits
                                                        </p>

                                                        <button
                                                            type="button"
                                                            className="Button Button--ghost Person-Filmography-More-Button"
                                                            onClick={() =>
                                                                setVisibleCredits(
                                                                    (current) =>
                                                                        current + FILMOGRAPHY_STEP
                                                                )
                                                            }
                                                        >
                                                            Show more credits
                                                            <ChevronDownIcon />
                                                        </button>
                                                    </div>
                                                )
                                            }
                                        </>
                                    ) : (
                                        <p className="Person-Empty">
                                            No {activeLabel.toLowerCase()} credits
                                            {mediaFilter === "all"
                                                ? ""
                                                : ` for ${mediaFilter === "tv" ? "TV" : "movies"}`}
                                            {" "}are available for this person.
                                        </p>
                                    )
                                }
                            </div>
                        </section>
                    </div>

                    <aside className="Person-Sidebar">
                        <section className="Person-Section">
                            <h2>Personal details</h2>

                            <div className="Person-Details-Grid">
                                <div className="Person-Detail">
                                    <span>Known for</span>
                                    <strong>{person.knownForDepartment || "Not available"}</strong>
                                </div>

                                <div className="Person-Detail">
                                    <span>Birthday</span>
                                    <strong>{formatDate(person.birthday)}</strong>
                                </div>

                                <div className="Person-Detail">
                                    <span>Place of birth</span>
                                    <strong>{person.placeOfBirth || "Not available"}</strong>
                                </div>

                                <div className="Person-Detail">
                                    <span>Gender</span>
                                    <strong>{person.genderLabel || "Not specified"}</strong>
                                </div>
                            </div>
                        </section>

                        <section className="Person-Section">
                            <div className="Person-Section-Header">
                                <h2>Awards &amp; Nominations</h2>
                                <span className="Person-Section-Mark" aria-hidden="true">
                                    <SparkleIcon />
                                </span>
                            </div>

                            {renderAwards()}
                        </section>
                    </aside>
                </div>
            </main>

            <SiteFooter />
        </div>
    )
}

export default Person
