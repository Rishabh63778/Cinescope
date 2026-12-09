import TvCard from "./TvCard.jsx"

function TvShowGrid({ shows = [], className = "", onFavouriteToggle }) {
    return (
        <div className={`Movie-Grid${className ? ` ${className}` : ""}`}>
            {
                shows.map((show) => (
                    <TvCard
                        key={show.id}
                        show={show}
                        onFavouriteToggle={onFavouriteToggle?.(show)}
                    />
                ))
            }
        </div>
    )
}

export default TvShowGrid
