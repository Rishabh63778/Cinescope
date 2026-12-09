function SeasonSelector({ seasons = [], activeSeasonNumber, onChange, loading = false }) {
    const handleSelect = (seasonNumber, event) => {
        onChange?.(seasonNumber)

        event?.currentTarget?.scrollIntoView({
            behavior: "smooth",
            block: "nearest",
            inline: "center"
        })
    }

    return (
        <div
            className={`Season-Selector${loading ? " is-loading" : ""}`}
            role="tablist"
            aria-label="Choose a season"
        >
            {
                seasons.map((season) => {
                    const active = Number(season.seasonNumber) === Number(activeSeasonNumber)
                    const episodeCount = Number(season.episodeCount)

                    return (
                        <button
                            key={season.seasonNumber}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            className={`Season-Selector-Item${active ? " is-active" : ""}`}
                            onClick={(event) => handleSelect(season.seasonNumber, event)}
                        >
                            <span className="Season-Selector-Copy">
                                <strong>
                                    {season.seasonNumber === 0 ? "Specials" : season.name}
                                </strong>
                                <span>
                                    {
                                        Number.isFinite(episodeCount) && episodeCount > 0
                                            ? `${episodeCount} episodes`
                                            : "Episodes TBA"
                                    }
                                </span>
                            </span>

                            {
                                season.year && (
                                    <span className="Season-Selector-Year">
                                        {season.year}
                                    </span>
                                )
                            }
                        </button>
                    )
                })
            }
        </div>
    )
}

export default SeasonSelector
