const FALLBACK_MONTHS = [
    { month: 1, label: "January", shortLabel: "Jan" },
    { month: 2, label: "February", shortLabel: "Feb" },
    { month: 3, label: "March", shortLabel: "Mar" },
    { month: 4, label: "April", shortLabel: "Apr" },
    { month: 5, label: "May", shortLabel: "May" },
    { month: 6, label: "June", shortLabel: "Jun" },
    { month: 7, label: "July", shortLabel: "Jul" },
    { month: 8, label: "August", shortLabel: "Aug" },
    { month: 9, label: "September", shortLabel: "Sep" },
    { month: 10, label: "October", shortLabel: "Oct" },
    { month: 11, label: "November", shortLabel: "Nov" },
    { month: 12, label: "December", shortLabel: "Dec" }
]

const pluralize = (count, singular, plural = `${singular}s`) => (
    `${count} ${count === 1 ? singular : plural}`
)

// Accessible, dependency-free stacked bar chart for 12 months of viewings.
function MonthlyActivityChart({ months = [], year, mostActiveMonth = undefined }) {
    const source = Array.isArray(months) ? months : []
    const normalizedMonths = FALLBACK_MONTHS.map((meta) => {
        const match = source.find((item) => Number(item?.month) === meta.month)

        return {
            ...meta,
            entries: Number(match?.entries) || 0,
            movies: Number(match?.movies) || 0,
            tvShows: Number(match?.tvShows) || 0
        }
    })

    const totalEntries = normalizedMonths.reduce(
        (sum, month) => sum + month.entries,
        0
    )
    const activeMonths = normalizedMonths.filter((month) => month.entries > 0).length
    const maxEntries = Math.max(1, ...normalizedMonths.map((month) => month.entries))

    let derivedPeak = null

    normalizedMonths.forEach((month) => {
        if (
            month.entries > 0
            && (!derivedPeak || month.entries > derivedPeak.entries)
        ) {
            derivedPeak = month
        }
    })

    const peakMonthNumber = mostActiveMonth === undefined
        ? (derivedPeak?.month ?? null)
        : (Number(mostActiveMonth?.month) || null)
    const peakMonth = peakMonthNumber
        ? normalizedMonths[peakMonthNumber - 1] || null
        : null

    return (
        <figure
            className="MonthlyChart"
            aria-label={`Monthly viewing activity for ${year}`}
        >
            <div className="MonthlyChart-Legend" aria-hidden="true">
                <span className="MonthlyChart-LegendItem">
                    <span className="MonthlyChart-Swatch MonthlyChart-Swatch--movie" />
                    Movies
                </span>
                <span className="MonthlyChart-LegendItem">
                    <span className="MonthlyChart-Swatch MonthlyChart-Swatch--tv" />
                    TV shows
                </span>
                <span className="MonthlyChart-LegendHint">
                    Focus or hover a month for exact counts
                </span>
            </div>

            <div className="MonthlyChart-Plot">
                {
                    normalizedMonths.map((month) => {
                        const hasEntries = month.entries > 0
                        const isPeak = hasEntries && month.month === peakMonthNumber
                        const heightPercent = hasEntries
                            ? Math.max((month.entries / maxEntries) * 100, 5)
                            : 0
                        const movieShare = hasEntries
                            ? (month.movies / month.entries) * 100
                            : 0
                        const tvShare = hasEntries
                            ? (month.tvShows / month.entries) * 100
                            : 0
                        const detailLabel = `${month.label} ${year}: ${pluralize(month.entries, "viewing")}, ${pluralize(month.movies, "movie")}, ${pluralize(month.tvShows, "TV show")}${isPeak ? ". Most active month." : "."}`

                        return (
                            <div
                                key={month.month}
                                className={
                                    `MonthlyChart-Column${isPeak ? " is-peak" : ""}${hasEntries ? "" : " is-empty"}`
                                }
                                tabIndex={0}
                                role="img"
                                aria-label={detailLabel}
                            >
                                <div className="MonthlyChart-Tooltip" aria-hidden="true">
                                    <strong>{month.label}</strong>
                                    <span>{pluralize(month.entries, "viewing")}</span>
                                    <span>
                                        {pluralize(month.movies, "movie")} · {pluralize(month.tvShows, "TV show")}
                                    </span>
                                </div>

                                <div className="MonthlyChart-Track" aria-hidden="true">
                                    {
                                        hasEntries && (
                                            <div
                                                className="MonthlyChart-Bar"
                                                style={{ height: `${heightPercent}%` }}
                                            >
                                                {
                                                    month.movies > 0 && (
                                                        <span
                                                            className="MonthlyChart-Segment MonthlyChart-Segment--movie"
                                                            style={{ height: `${movieShare}%` }}
                                                        />
                                                    )
                                                }
                                                {
                                                    month.tvShows > 0 && (
                                                        <span
                                                            className="MonthlyChart-Segment MonthlyChart-Segment--tv"
                                                            style={{ height: `${tvShare}%` }}
                                                        />
                                                    )
                                                }
                                            </div>
                                        )
                                    }
                                </div>

                                <span className="MonthlyChart-Month" aria-hidden="true">
                                    {month.shortLabel}
                                </span>
                            </div>
                        )
                    })
                }
            </div>

            <figcaption className="MonthlyChart-Caption">
                {
                    totalEntries === 0
                        ? `No viewings logged in ${year} yet.`
                        : `${pluralize(totalEntries, "viewing")} across ${pluralize(activeMonths, "month")} in ${year}${peakMonth ? ` · Most active: ${peakMonth.label} (${peakMonth.entries})` : ""}.`
                }
            </figcaption>
        </figure>
    )
}

export default MonthlyActivityChart
