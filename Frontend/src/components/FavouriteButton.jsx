import { useLocation, useNavigate } from "react-router-dom"
import { useAuth } from "../context/useAuth.js"
import { useFavourites } from "../context/useFavourites.js"
import { useToast } from "../context/useToast.js"
import { HeartIcon } from "./Icons.jsx"
import "../styles/FavouriteButton.css"

function FavouriteButton({
    movieId,
    mediaType = "movie",
    title = "",
    variant = "pill",
    className = "",
    showLabel = true,
    onToggled
}) {
    const { user, loading: authLoading } = useAuth()
    const { isFavourite, isPending, loading: favouritesLoading, toggleFavourite } = useFavourites()
    const { notify } = useToast()
    const navigate = useNavigate()
    const location = useLocation()

    const normalizedMediaType = mediaType === "tv" ? "tv" : "movie"
    const mediaLabel = normalizedMediaType === "tv" ? "TV show" : "movie"
    const active = isFavourite(movieId, normalizedMediaType)
    const pending = isPending(movieId, normalizedMediaType)
    const isIcon = variant === "icon"

    const handleClick = async (event) => {
        event.preventDefault()
        event.stopPropagation()

        if (authLoading || favouritesLoading || pending) return

        if (!user) {
            notify("Sign in to save titles to your library.", { variant: "info" })
            navigate("/login", {
                state: { from: `${location.pathname}${location.search}` }
            })
            return
        }

        try {
            const nowFavourite = await toggleFavourite(movieId, normalizedMediaType)

            notify(
                nowFavourite
                    ? `${title ? `${title} added` : "Added"} to favourites.`
                    : `${title ? `${title} removed` : "Removed"} from favourites.`,
                { variant: nowFavourite ? "success" : "info" }
            )

            onToggled?.(nowFavourite)
        } catch (error) {
            if (error.code === "AUTH_REQUIRED" || error.response?.status === 401) {
                notify("Your session expired. Please sign in again.", { variant: "error" })
                navigate("/login", {
                    state: { from: `${location.pathname}${location.search}` }
                })
                return
            }

            notify(
                error.response?.data?.message || "Unable to update favourites right now.",
                { variant: "error" }
            )
        }
    }

    const label = pending
        ? "Saving…"
        : active
            ? "In favourites"
            : "Add to favourites"

    const accessibleLabel = pending
        ? "Saving favourite"
        : active
            ? `Remove ${title || mediaLabel} from favourites`
            : `Add ${title || mediaLabel} to favourites`

    return (
        <button
            type="button"
            className={`Favourite-Button Favourite-Button--${variant}${active ? " is-active" : ""}${className ? ` ${className}` : ""}`}
            onClick={handleClick}
            disabled={pending || authLoading || favouritesLoading}
            aria-pressed={user ? active : undefined}
            aria-label={accessibleLabel}
            title={accessibleLabel}
        >
            <HeartIcon className="Favourite-Button-Icon" filled={active} />

            {
                showLabel && !isIcon && (
                    <span className="Favourite-Button-Label">{label}</span>
                )
            }

            {
                pending && (
                    <span className="Favourite-Button-Spinner" aria-hidden="true" />
                )
            }
        </button>
    )
}

export default FavouriteButton
