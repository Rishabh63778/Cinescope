import { useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { useAuth } from "../context/useAuth.js"
import { useDiary } from "../context/useDiary.js"
import { useToast } from "../context/useToast.js"
import {
    BookOpenIcon,
    CheckIcon
} from "./Icons.jsx"
import WatchDialog from "./WatchDialog.jsx"
import "../styles/WatchButton.css"

const normalizeMediaType = (value) => (
    value === "tv" ? "tv" : "movie"
)

function WatchButton({
    mediaId,
    mediaType = "movie",
    title = "",
    posterUrl = null,
    releaseDate = null,
    variant = "pill",
    className = "",
    showLabel = true,
    onChanged
}) {
    const { user, loading: authLoading } = useAuth()
    const { getWatchedInfo, loading: diaryLoading } = useDiary()
    const { notify } = useToast()
    const navigate = useNavigate()
    const location = useLocation()

    const [dialogOpen, setDialogOpen] = useState(false)

    const normalizedType = normalizeMediaType(mediaType)
    const mediaLabel = normalizedType === "tv" ? "TV show" : "movie"
    const info = getWatchedInfo(mediaId, normalizedType)
    const active = Boolean(info)
    const watchCount = Number(info?.watchCount) || 0
    const isIcon = variant === "icon"
    const loadingState = Boolean(user) && diaryLoading && !active

    const handleClick = (event) => {
        event.preventDefault()
        event.stopPropagation()

        if (authLoading) return

        if (!user) {
            notify("Sign in to keep a private viewing diary.", { variant: "info" })
            navigate("/login", {
                state: { from: `${location.pathname}${location.search}` }
            })
            return
        }

        setDialogOpen(true)
    }

    const label = active
        ? watchCount > 1
            ? `Watched ${watchCount}×`
            : "Watched"
        : "Mark watched"

    const accessibleLabel = active
        ? `Watched ${title || mediaLabel}${watchCount > 1 ? ` ${watchCount} times` : ""}. Open diary`
        : `Mark ${title || mediaLabel} as watched`

    return (
        <>
            <button
                type="button"
                className={`Watch-Button Watch-Button--${variant}${active ? " is-active" : ""}${className ? ` ${className}` : ""}`}
                onClick={handleClick}
                disabled={authLoading || loadingState}
                aria-haspopup="dialog"
                aria-label={accessibleLabel}
                title={accessibleLabel}
            >
                <span className="Watch-Button-IconWrap" aria-hidden="true">
                    {
                        active
                            ? <CheckIcon className="Watch-Button-Icon" />
                            : <BookOpenIcon className="Watch-Button-Icon" />
                    }

                    {
                        isIcon && active && watchCount > 1 && (
                            <span className="Watch-Button-Badge">{watchCount}</span>
                        )
                    }
                </span>

                {
                    showLabel && !isIcon && (
                        <span className="Watch-Button-Label">{label}</span>
                    )
                }
            </button>

            <WatchDialog
                key={`${dialogOpen ? "open" : "closed"}:${normalizedType}:${mediaId}`}
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                mediaId={mediaId}
                mediaType={normalizedType}
                title={title}
                posterUrl={posterUrl}
                releaseDate={releaseDate}
                onChanged={onChanged}
            />
        </>
    )
}

export default WatchButton
