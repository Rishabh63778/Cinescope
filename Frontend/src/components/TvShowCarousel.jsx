import MovieRow from "./MovieRow.jsx"
import TvCard from "./TvCard.jsx"
import { TvIcon } from "./Icons.jsx"

function TvShowCarousel({
    shows = [],
    emptyMessage = "No TV shows are available in this collection yet.",
    ...props
}) {
    return (
        <MovieRow
            {...props}
            items={shows}
            eyebrowIcon={TvIcon}
            emptyMessage={emptyMessage}
            renderItem={(show) => <TvCard key={show.id} show={show} />}
        />
    )
}

export default TvShowCarousel
