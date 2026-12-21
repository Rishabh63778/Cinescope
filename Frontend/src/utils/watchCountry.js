import {
    DEFAULT_WATCH_COUNTRY,
    WATCH_COUNTRIES,
    WATCH_COUNTRY_STORAGE_KEY
} from "../constants/watchCountries.js"

export const normalizeWatchCountryCode = (value) => (
    typeof value === "string" ? value.trim().toUpperCase() : ""
)

export const isSupportedWatchCountry = (value) => {
    const code = normalizeWatchCountryCode(value)

    return WATCH_COUNTRIES.some((country) => country.code === code)
}

export const normalizeWatchCountry = (value) => {
    const code = normalizeWatchCountryCode(value)

    return isSupportedWatchCountry(code) ? code : DEFAULT_WATCH_COUNTRY
}

export const getWatchCountry = (value) => {
    const code = normalizeWatchCountry(value)

    return WATCH_COUNTRIES.find((country) => country.code === code)
        || WATCH_COUNTRIES[0]
}

export const readStoredWatchCountry = (storage) => {
    try {
        return normalizeWatchCountry(storage?.getItem?.(WATCH_COUNTRY_STORAGE_KEY))
    } catch {
        return DEFAULT_WATCH_COUNTRY
    }
}

export const getInitialWatchCountry = () => {
    if (typeof window === "undefined") return DEFAULT_WATCH_COUNTRY

    try {
        return readStoredWatchCountry(window.localStorage)
    } catch {
        return DEFAULT_WATCH_COUNTRY
    }
}

export const saveWatchCountry = (value) => {
    if (typeof window === "undefined") return

    try {
        window.localStorage.setItem(
            WATCH_COUNTRY_STORAGE_KEY,
            normalizeWatchCountry(value)
        )
    } catch {
        // Storage may be unavailable (private browsing, quota). The selection
        // still works for this page; persistence is a progressive enhancement.
    }
}
