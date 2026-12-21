import test from "node:test"
import assert from "node:assert/strict"
import {
    DEFAULT_WATCH_COUNTRY,
    WATCH_COUNTRIES,
    WATCH_COUNTRY_STORAGE_KEY
} from "../src/constants/watchCountries.js"
import {
    getInitialWatchCountry,
    getWatchCountry,
    isSupportedWatchCountry,
    normalizeWatchCountry,
    readStoredWatchCountry,
    saveWatchCountry
} from "../src/utils/watchCountry.js"
import {
    WATCH_PROVIDER_ATTRIBUTION,
    WATCH_PROVIDER_CATEGORIES,
    getWatchProvidersEndpoint
} from "../src/utils/watchProviders.js"

const createStorage = (initial = {}) => {
    const data = new Map(Object.entries(initial))

    return {
        getItem(key) {
            return data.has(key) ? data.get(key) : null
        },
        setItem(key, value) {
            data.set(key, String(value))
        }
    }
}

test("supports the required countries with India as the default", () => {
    assert.equal(DEFAULT_WATCH_COUNTRY, "IN")
    assert.deepEqual(
        WATCH_COUNTRIES.map((country) => country.code),
        ["IN", "US", "GB", "CA", "AU", "DE", "FR"]
    )
    assert.ok(WATCH_COUNTRIES.every((country) => country.name && country.flag))
    assert.deepEqual(getWatchCountry("in"), {
        code: "IN",
        name: "India",
        flag: "🇮🇳"
    })
    assert.equal(getWatchCountry("unknown").code, "IN")
})

test("normalizes country codes and falls back to India for unsupported values", () => {
    assert.equal(normalizeWatchCountry(" us "), "US")
    assert.equal(normalizeWatchCountry("gb"), "GB")
    assert.equal(normalizeWatchCountry("XX"), "IN")
    assert.equal(normalizeWatchCountry(""), "IN")
    assert.equal(normalizeWatchCountry(null), "IN")
    assert.equal(isSupportedWatchCountry("fr"), true)
    assert.equal(isSupportedWatchCountry("ZZ"), false)
})

test("reads only supported stored countries and tolerates unavailable storage", () => {
    const storage = createStorage({ [WATCH_COUNTRY_STORAGE_KEY]: "us" })

    assert.equal(readStoredWatchCountry(storage), "US")
    assert.equal(
        readStoredWatchCountry(createStorage({ [WATCH_COUNTRY_STORAGE_KEY]: "XX" })),
        "IN"
    )
    assert.equal(readStoredWatchCountry(createStorage()), "IN")
    assert.equal(readStoredWatchCountry({
        getItem() {
            throw new Error("blocked")
        }
    }), "IN")
    assert.equal(readStoredWatchCountry(null), "IN")
    assert.equal(getInitialWatchCountry(), "IN")
})

test("persists the selected country and restores it on the next visit", () => {
    const storage = createStorage()
    const originalWindow = globalThis.window

    globalThis.window = { localStorage: storage }

    try {
        saveWatchCountry("us")
        assert.equal(storage.getItem(WATCH_COUNTRY_STORAGE_KEY), "US")
        assert.equal(getInitialWatchCountry(), "US")

        saveWatchCountry("XX")
        assert.equal(storage.getItem(WATCH_COUNTRY_STORAGE_KEY), "IN")
        assert.equal(getInitialWatchCountry(), "IN")

        globalThis.window = {
            localStorage: {
                getItem() {
                    throw new Error("blocked")
                },
                setItem() {
                    throw new Error("blocked")
                }
            }
        }

        assert.doesNotThrow(() => saveWatchCountry("FR"))
        assert.equal(getInitialWatchCountry(), "IN")
    } finally {
        if (originalWindow === undefined) {
            delete globalThis.window
        } else {
            globalThis.window = originalWindow
        }
    }
})

test("builds the correct provider endpoint for both media types", () => {
    assert.equal(
        getWatchProvidersEndpoint("movie", 550),
        "/movies/550/watch-providers"
    )
    assert.equal(
        getWatchProvidersEndpoint("movie", "550"),
        "/movies/550/watch-providers"
    )
    assert.equal(
        getWatchProvidersEndpoint("tv", 1399),
        "/tv/1399/watch-providers"
    )

    ;["person", "", null, undefined].forEach((mediaType) => {
        assert.throws(() => getWatchProvidersEndpoint(mediaType, 550))
    })

    ;["abc", "0", -1, 1.5, null, undefined].forEach((mediaId) => {
        assert.throws(() => getWatchProvidersEndpoint("movie", mediaId))
    })
})

test("exposes the three availability categories and JustWatch attribution", () => {
    assert.deepEqual(
        WATCH_PROVIDER_CATEGORIES.map((category) => category.label),
        ["Stream", "Rent", "Buy"]
    )
    assert.deepEqual(
        WATCH_PROVIDER_CATEGORIES.map((category) => category.key),
        ["stream", "rent", "buy"]
    )
    assert.equal(
        WATCH_PROVIDER_ATTRIBUTION,
        "Streaming availability powered by JustWatch."
    )
})
