import ApiError from "./apierror.js"

const WATCH_PROVIDER_COUNTRIES = Object.freeze([
    { code: "IN", name: "India", flag: "🇮🇳" },
    { code: "US", name: "United States", flag: "🇺🇸" },
    { code: "GB", name: "United Kingdom", flag: "🇬🇧" },
    { code: "CA", name: "Canada", flag: "🇨🇦" },
    { code: "AU", name: "Australia", flag: "🇦🇺" },
    { code: "DE", name: "Germany", flag: "🇩🇪" },
    { code: "FR", name: "France", flag: "🇫🇷" }
])

const DEFAULT_WATCH_PROVIDER_COUNTRY = "IN"

const WATCH_PROVIDER_COUNTRY_CODES = new Set(
    WATCH_PROVIDER_COUNTRIES.map((country) => country.code)
)

const normalizeCountryCode = (value) => (
    typeof value === "string" ? value.trim().toUpperCase() : ""
)

const getWatchProviderCountry = (value) => {
    const code = normalizeCountryCode(value)

    return WATCH_PROVIDER_COUNTRIES.find((country) => country.code === code)
        || WATCH_PROVIDER_COUNTRIES.find(
            (country) => country.code === DEFAULT_WATCH_PROVIDER_COUNTRY
        )
}

const parseWatchProviderCountry = (value) => {
    if (value === undefined || value === null || value === "") {
        return DEFAULT_WATCH_PROVIDER_COUNTRY
    }

    const code = normalizeCountryCode(value)

    if (!WATCH_PROVIDER_COUNTRY_CODES.has(code)) {
        throw new ApiError(
            400,
            `Unsupported country. Use one of: ${Array.from(WATCH_PROVIDER_COUNTRY_CODES).join(", ")}`
        )
    }

    return code
}

export {
    WATCH_PROVIDER_COUNTRIES,
    DEFAULT_WATCH_PROVIDER_COUNTRY,
    getWatchProviderCountry,
    parseWatchProviderCountry
}
