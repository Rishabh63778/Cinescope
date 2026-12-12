import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import {
    buildYouTubeEmbedUrl,
    isValidYouTubeVideoId,
    resolveTrailerVideo
} from "../src/utils/youtube.js"

const youtubeVideo = (overrides = {}) => ({
    key: "dfeUzm6KF4g",
    site: "YouTube",
    type: "Trailer",
    official: true,
    ...overrides
})

test("accepts only 11-character YouTube video IDs", () => {
    assert.equal(isValidYouTubeVideoId("dfeUzm6KF4g"), true)
    assert.equal(isValidYouTubeVideoId("KPLWWIOCOOQ"), true)
    assert.equal(isValidYouTubeVideoId("abc_DEF-123"), true)
    assert.equal(isValidYouTubeVideoId("short"), false)
    assert.equal(isValidYouTubeVideoId("toolongvideo"), false)
    assert.equal(isValidYouTubeVideoId("abc&origin=evil"), false)
    assert.equal(isValidYouTubeVideoId("https://youtu.be/x"), false)
    assert.equal(isValidYouTubeVideoId(null), false)
})

test("builds an encoded embed URL with the current origin", () => {
    assert.equal(
        buildYouTubeEmbedUrl("dfeUzm6KF4g", "https://cinescope.amrishabh.tech"),
        "https://www.youtube.com/embed/dfeUzm6KF4g?origin=https%3A%2F%2Fcinescope.amrishabh.tech"
    )
})

test("omits the origin parameter when no origin is available", () => {
    assert.equal(
        buildYouTubeEmbedUrl("dfeUzm6KF4g", ""),
        "https://www.youtube.com/embed/dfeUzm6KF4g"
    )
    assert.equal(buildYouTubeEmbedUrl("not-valid", "https://example.com"), null)
})

test("prefers the backend-selected trailer when its key is valid", () => {
    const trailer = youtubeVideo({ key: "KPLWWIOCOOQ" })
    const result = resolveTrailerVideo({
        trailer,
        videos: [youtubeVideo({ key: "W4gLFBNGgiY", official: false })]
    })

    assert.equal(result, trailer)
})

test("falls back to the best valid trailer when the selected key is invalid", () => {
    const result = resolveTrailerVideo({
        trailer: youtubeVideo({ key: "bad-key" }),
        videos: [
            youtubeVideo({ key: "AAAAAAAAAAA", type: "Teaser", official: false }),
            youtubeVideo({ key: "BBBBBBBBBBB", type: "Trailer", official: false }),
            youtubeVideo({ key: "CCCCCCCCCCC", type: "Trailer", official: true })
        ]
    })

    assert.equal(result.key, "CCCCCCCCCCC")
})

test("ignores non-YouTube videos and clips without a trailer", () => {
    assert.equal(
        resolveTrailerVideo({
            trailer: null,
            videos: [
                youtubeVideo({ site: "Vimeo" }),
                youtubeVideo({ type: "Clip", official: true })
            ]
        }),
        null
    )

    assert.equal(resolveTrailerVideo(null), null)
})

test("keeps the global referrer policy compatible with YouTube embeds", async () => {
    const indexHtml = await readFile(
        new URL("../index.html", import.meta.url),
        "utf8"
    )
    const vercelConfig = JSON.parse(await readFile(
        new URL("../vercel.json", import.meta.url),
        "utf8"
    ))

    assert.match(
        indexHtml,
        /<meta\s+name="referrer"\s+content="strict-origin-when-cross-origin"\s*\/?>/
    )

    const policyHeader = vercelConfig.headers
        .flatMap((entry) => entry.headers)
        .find((header) => header.key === "Referrer-Policy")

    assert.equal(policyHeader?.value, "strict-origin-when-cross-origin")
})

