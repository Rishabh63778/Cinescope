import test from "node:test"
import assert from "node:assert/strict"
import {
    formatWatchedDateLocal,
    getLocalToday,
    getLocalTimezoneOffsetMinutes,
    getReleaseYear,
    isRealDateString,
    parseDateOnly,
    toWatchedDateInput,
    validateWatchedDateInput
} from "../src/utils/diaryDates.js"
import {
    annotateEntriesLocally,
    compareDiaryEntriesAsc,
    getMediaTypeLabel,
    getWatchBadgeLabel,
    getWatchedEntryKey,
    sortDiaryEntriesDesc
} from "../src/utils/diaryEntries.js"

test("formats local today from local calendar parts", () => {
    assert.equal(getLocalToday(new Date(2026, 0, 5, 23, 59)), "2026-01-05")
    assert.equal(getLocalToday(new Date(2026, 11, 31, 0, 1)), "2026-12-31")
    assert.equal(typeof getLocalTimezoneOffsetMinutes(new Date()), "number")
})

test("parses only real YYYY-MM-DD calendar dates", () => {
    assert.deepEqual(parseDateOnly("2024-02-29"), {
        year: 2024,
        month: 2,
        day: 29
    })
    assert.deepEqual(parseDateOnly(" 2026-07-04 "), {
        year: 2026,
        month: 7,
        day: 4
    })

    assert.equal(parseDateOnly("2025-02-29"), null)
    assert.equal(parseDateOnly("2026-13-01"), null)
    assert.equal(parseDateOnly("2026-04-31"), null)
    assert.equal(parseDateOnly("2026-1-5"), null)
    assert.equal(parseDateOnly("05/01/2026"), null)
    assert.equal(parseDateOnly(""), null)
    assert.equal(parseDateOnly(null), null)
    assert.equal(parseDateOnly(20260101), null)

    assert.equal(isRealDateString("2026-12-22"), true)
    assert.equal(isRealDateString("2026-02-30"), false)
})

test("validates watched date input against missing, invalid and future dates", () => {
    const today = "2026-06-15"

    assert.equal(validateWatchedDateInput("", today), "Choose the date you watched it.")
    assert.equal(validateWatchedDateInput("   ", today), "Choose the date you watched it.")
    assert.equal(validateWatchedDateInput("2026-02-30", today), "Enter a valid calendar date.")
    assert.equal(validateWatchedDateInput("not-a-date", today), "Enter a valid calendar date.")
    assert.equal(
        validateWatchedDateInput("2026-06-16", today),
        "Watched date cannot be in the future."
    )
    assert.equal(validateWatchedDateInput("2026-06-15", today), "")
    assert.equal(validateWatchedDateInput("1999-12-31", today), "")
})

test("builds date-only inputs from diary entries without timezone drift", () => {
    assert.equal(
        toWatchedDateInput({ watchedDate: "2026-03-08", watchedAt: "2026-03-07T23:00:00.000Z" }),
        "2026-03-08"
    )
    assert.equal(
        toWatchedDateInput({ watchedAt: "2024-02-29T12:00:00.000Z" }),
        "2024-02-29"
    )
    assert.equal(
        toWatchedDateInput({ watchedAt: "not-a-date", watchedDate: "invalid" }, "fallback"),
        "fallback"
    )
    assert.equal(toWatchedDateInput(null, "2026-01-01"), "2026-01-01")
})

test("formats stored dates from local calendar parts and handles fallbacks", () => {
    const expected = new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric"
    }).format(new Date(2026, 4, 14))

    assert.equal(formatWatchedDateLocal("2026-05-14"), expected)
    assert.ok(formatWatchedDateLocal("2026-05-14", { weekday: "short" }).includes("2026"))
    assert.equal(formatWatchedDateLocal("not-a-date"), "not-a-date")
    assert.equal(formatWatchedDateLocal(null), "Date unknown")
})

test("extracts release years only from valid date strings", () => {
    assert.equal(getReleaseYear("2021-12-17"), "2021")
    assert.equal(getReleaseYear("invalid"), null)
    assert.equal(getReleaseYear(""), null)
    assert.equal(getReleaseYear(undefined), null)
})

test("builds stable watched keys per media namespace", () => {
    assert.equal(getWatchedEntryKey("movie", 550), "movie:550")
    assert.equal(getWatchedEntryKey("tv", "1396"), "tv:1396")
    assert.equal(getWatchedEntryKey("other", 42), "movie:42")
    assert.equal(getWatchedEntryKey("movie", "abc"), "")
})

test("sorts entries ascending and descending with deterministic tie-breaks", () => {
    const entries = [
        { id: "b", watchedAt: "2026-01-10T12:00:00.000Z" },
        { id: "c", watchedAt: "2026-01-02T12:00:00.000Z" },
        { id: "a", watchedAt: "2026-01-10T12:00:00.000Z" },
        { id: "d", watchedAt: "invalid" }
    ]

    assert.deepEqual(
        [...entries].sort(compareDiaryEntriesAsc).map((entry) => entry.id),
        ["d", "c", "a", "b"]
    )
    assert.deepEqual(
        sortDiaryEntriesDesc(entries).map((entry) => entry.id),
        ["b", "a", "c", "d"]
    )
    assert.deepEqual(entries.map((entry) => entry.id), ["b", "c", "a", "d"])
})

test("recomputes watch numbers, rewatch flags and title totals locally", () => {
    const entries = [
        { id: "r2", watchedAt: "2026-03-10T12:00:00.000Z", watchNumber: null },
        { id: "r1", watchedAt: "2026-01-05T12:00:00.000Z", watchNumber: null },
        { id: "tie-a", watchedAt: "2026-03-10T12:00:00.000Z" },
        { id: "tie-b", watchedAt: "2026-03-10T12:00:00.000Z" }
    ]
    const annotated = annotateEntriesLocally(entries)

    assert.deepEqual(
        annotated.map((entry) => entry.id),
        ["tie-b", "tie-a", "r2", "r1"]
    )
    assert.deepEqual(
        annotated.map((entry) => entry.watchNumber),
        [4, 3, 2, 1]
    )
    assert.deepEqual(
        annotated.map((entry) => entry.isRewatch),
        [true, true, true, false]
    )
    assert.ok(annotated.every((entry) => entry.titleWatchCount === 4))
    assert.deepEqual(annotateEntriesLocally([]), [])
})

test("labels first watches, rewatches and media types", () => {
    assert.equal(getWatchBadgeLabel({ watchNumber: 1, isRewatch: false }), "First watch")
    assert.equal(getWatchBadgeLabel({ watchNumber: 2, isRewatch: true }), "Rewatch 1")
    assert.equal(getWatchBadgeLabel({ watchNumber: 4, isRewatch: true }), "Rewatch 3")
    assert.equal(getWatchBadgeLabel({ watchNumber: null, isRewatch: true }), "Rewatch")
    assert.equal(getWatchBadgeLabel({}), "First watch")
    assert.equal(getWatchBadgeLabel(null), "First watch")

    assert.equal(getMediaTypeLabel("movie"), "Movie")
    assert.equal(getMediaTypeLabel("tv"), "TV show")
    assert.equal(getMediaTypeLabel("unknown"), "Movie")
})
