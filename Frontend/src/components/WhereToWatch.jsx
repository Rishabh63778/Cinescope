import { memo, useEffect, useMemo, useState } from "react"
import { fetchWatchProviders } from "../api/watchProviders.js"
import {
    WATCH_COUNTRIES,
    WATCH_COUNTRY_STORAGE_KEY
} from "../constants/watchCountries.js"
import {
    getInitialWatchCountry,
    getWatchCountry,
    normalizeWatchCountry,
    saveWatchCountry
} from "../utils/watchCountry.js"
import {
    WATCH_PROVIDER_ATTRIBUTION,
    WATCH_PROVIDER_CATEGORIES
} from "../utils/watchProviders.js"
import getInitials from "../utils/initials.js"
import { ChevronDownIcon, ExternalLinkIcon } from "./Icons.jsx"
import "../styles/WhereToWatch.css"

const ProviderLogo = memo(function ProviderLogo({ provider }) {
    const [failed, setFailed] = useState(false)
    const showImage = Boolean(provider.logoUrl) && !failed

    return (
        <span className="Watch-Provider-Logo-Wrap" aria-hidden="true">
            {
                showImage ? (
                    <img
                        className="Watch-Provider-Logo"
                        src={provider.logoUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onError={() => setFailed(true)}
                    />
                ) : (
                    <span className="Watch-Provider-Logo-Fallback">
                        {getInitials(provider.name)}
                    </span>
                )
            }
        </span>
    )
})

const ProviderCard = memo(function ProviderCard({ provider, link }) {
    const content = (
        <>
            <ProviderLogo provider={provider} />

            <span className="Watch-Provider-Name" title={provider.name}>
                {provider.name}
            </span>

            {
                link && (
                    <span className="Watch-Provider-External" aria-hidden="true">
                        <ExternalLinkIcon />
                    </span>
                )
            }
        </>
    )

    if (!link) {
        return (
            <div className="Watch-Provider">
                {content}
            </div>
        )
    }

    return (
        <a
            className="Watch-Provider"
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            title={`View ${provider.name} availability on TMDB`}
        >
            {content}
            <span className="Sr-Only"> (opens in a new tab)</span>
        </a>
    )
})

const ProviderCategory = memo(function ProviderCategory({
    category,
    providers,
    link
}) {
    if (providers.length === 0) return null

    return (
        <div className="Watch-Category">
            <div className="Watch-Category-Header">
                <h3>{category.label}</h3>
                <span>{category.description}</span>
            </div>

            <div className="Watch-Provider-Grid">
                {
                    providers.map((provider) => (
                        <ProviderCard
                            key={provider.id}
                            provider={provider}
                            link={link}
                        />
                    ))
                }
            </div>
        </div>
    )
})

function WatchSkeleton({ title }) {
    return (
        <div className="Watch-Skeleton" role="status">
            <span className="Sr-Only">
                Loading streaming availability{title ? ` for ${title}` : ""}
            </span>

            {
                WATCH_PROVIDER_CATEGORIES.map((category) => (
                    <div
                        className="Watch-Skeleton-Row"
                        key={category.key}
                        aria-hidden="true"
                    >
                        <div className="Skeleton-Block Watch-Skeleton-Heading" />

                        <div className="Watch-Skeleton-Cards">
                            {
                                [0, 1, 2].map((index) => (
                                    <div
                                        className="Skeleton-Block Watch-Skeleton-Card"
                                        key={index}
                                    />
                                ))
                            }
                        </div>
                    </div>
                ))
            }
        </div>
    )
}

const getRequestErrorMessage = (requestError) => (
    requestError?.response?.status === 404
        ? "Availability information is not available for this title right now."
        : requestError?.response?.data?.message
        || "Unable to load streaming availability right now."
)

function WhereToWatch({ mediaType, mediaId, title }) {
    const [country, setCountry] = useState(getInitialWatchCountry)
    const [result, setResult] = useState({
        key: null,
        data: null,
        error: ""
    })
    const [reloadToken, setReloadToken] = useState(0)

    // Keying the result by the active request means a country or title change
    // shows the loading state immediately without a synchronous state update.
    const requestKey = `${mediaType}:${mediaId}:${country}:${reloadToken}`
    const loading = result.key !== requestKey
    const providers = loading ? null : result.data
    const error = loading ? "" : result.error

    useEffect(() => {
        let active = true

        fetchWatchProviders({ mediaType, mediaId, country })
            .then((data) => {
                if (!active) return

                setResult({ key: requestKey, data, error: "" })
            })
            .catch((requestError) => {
                if (!active) return

                setResult({
                    key: requestKey,
                    data: null,
                    error: getRequestErrorMessage(requestError)
                })
            })

        return () => {
            active = false
        }
    }, [country, mediaId, mediaType, reloadToken, requestKey])

    // Keep multiple open tabs on the same country when storage is available.
    useEffect(() => {
        const handleStorage = (event) => {
            if (event.key !== WATCH_COUNTRY_STORAGE_KEY) return

            setCountry(normalizeWatchCountry(event.newValue))
        }

        window.addEventListener("storage", handleStorage)

        return () => {
            window.removeEventListener("storage", handleStorage)
        }
    }, [])

    const countryInfo = getWatchCountry(country)

    const groups = useMemo(
        () => WATCH_PROVIDER_CATEGORIES.map((category) => ({
            category,
            providers: Array.isArray(providers?.categories?.[category.key])
                ? providers.categories[category.key]
                : []
        })),
        [providers]
    )

    const hasProviders = groups.some((group) => group.providers.length > 0)
    const link = providers?.link || null
    const attribution = providers?.attribution || WATCH_PROVIDER_ATTRIBUTION
    const headingId = `where-to-watch-${mediaType}-${mediaId}-heading`
    const selectId = `where-to-watch-${mediaType}-${mediaId}-country`

    const handleCountryChange = (event) => {
        const nextCountry = normalizeWatchCountry(event.target.value)

        if (nextCountry === country) return

        saveWatchCountry(nextCountry)
        setCountry(nextCountry)
    }

    return (
        <section
            className="Detail-Section Watch-Section"
            aria-labelledby={headingId}
        >
            <div className="Detail-Section-Header Watch-Header">
                <div>
                    <span className="Eyebrow">Availability</span>
                    <h2 id={headingId}>Where to watch</h2>
                </div>

                <div className="Watch-Country">
                    <label
                        className="Watch-Country-Label"
                        htmlFor={selectId}
                    >
                        Available in:
                    </label>

                    <span className="Watch-Country-Select">
                        <select
                            id={selectId}
                            className="Watch-Select"
                            value={country}
                            onChange={handleCountryChange}
                        >
                            {
                                WATCH_COUNTRIES.map((item) => (
                                    <option key={item.code} value={item.code}>
                                        {item.flag} {item.name}
                                    </option>
                                ))
                            }
                        </select>

                        <ChevronDownIcon className="Watch-Country-Chevron" />
                    </span>
                </div>
            </div>

            <div className="Watch-Body" aria-live="polite">
                {
                    loading ? (
                        <WatchSkeleton title={title} />
                    ) : error ? (
                        <div className="Watch-Error" role="alert">
                            <div>
                                <strong>
                                    Streaming availability is taking a moment.
                                </strong>
                                <p>{error}</p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setReloadToken((current) => current + 1)}
                            >
                                Try again
                            </button>
                        </div>
                    ) : !hasProviders ? (
                        <div className="Watch-Empty">
                            <p>
                                No streaming availability found for this title in{" "}
                                {countryInfo.name}.
                            </p>
                        </div>
                    ) : (
                        <div className="Watch-Categories">
                            {
                                groups.map(({ category, providers: items }) => (
                                    <ProviderCategory
                                        key={category.key}
                                        category={category}
                                        providers={items}
                                        link={link}
                                    />
                                ))
                            }
                        </div>
                    )
                }
            </div>

            {
                !loading && !error && (
                    <p className="Watch-Attribution">{attribution}</p>
                )
            }
        </section>
    )
}

export default WhereToWatch
