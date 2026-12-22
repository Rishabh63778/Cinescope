import { useId, useState } from "react"
import { Link } from "react-router-dom"
import { deleteDiaryEntry, updateDiaryEntry } from "../api/diary.js"
import { useToast } from "../context/useToast.js"
import {
    getMediaTypeLabel,
    getWatchBadgeLabel
} from "../utils/diaryEntries.js"
import {
    formatWatchedDateLocal,
    getLocalTimezoneOffsetMinutes,
    getLocalToday,
    getReleaseYear,
    toWatchedDateInput,
    validateWatchedDateInput
} from "../utils/diaryDates.js"
import DiaryPoster from "./DiaryPoster.jsx"
import {
    CalendarIcon,
    FilmIcon,
    PencilIcon,
    RewatchIcon,
    TrashIcon,
    TvIcon
} from "./Icons.jsx"

function DiaryEntryRow({ entry, onChanged }) {
    const { notify } = useToast()
    const baseId = useId()
    const editInputId = `${baseId}-edit`
    const editErrorId = `${baseId}-edit-error`

    const mediaType = entry?.mediaType === "tv" ? "tv" : "movie"
    const title = entry?.title || "Untitled"
    const detailPath = mediaType === "tv"
        ? `/tv/${entry?.tmdbId}`
        : `/movie/${entry?.tmdbId}`
    const watchedDateValue = entry?.watchedDate || toWatchedDateInput(entry)
    const formattedDate = formatWatchedDateLocal(watchedDateValue, {
        weekday: "short"
    })
    const releaseYear = getReleaseYear(entry?.releaseDate)
    const titleWatchCount = Number(entry?.titleWatchCount)
    const today = getLocalToday()

    const [editing, setEditing] = useState(false)
    const [editDate, setEditDate] = useState("")
    const [editError, setEditError] = useState("")
    const [updating, setUpdating] = useState(false)

    const [confirmDelete, setConfirmDelete] = useState(false)
    const [deleting, setDeleting] = useState(false)
    const [removed, setRemoved] = useState(false)

    const busy = updating || deleting

    if (removed) return null

    const startEdit = () => {
        if (busy) return

        setEditing(true)
        setEditDate(toWatchedDateInput(entry, today))
        setEditError("")
        setConfirmDelete(false)
    }

    const cancelEdit = () => {
        if (updating) return

        setEditing(false)
        setEditDate("")
        setEditError("")
    }

    const handleUpdate = async (event) => {
        event.preventDefault()

        if (busy) return

        const validationError = validateWatchedDateInput(editDate, today)

        if (validationError) {
            setEditError(validationError)
            return
        }

        setEditError("")
        setUpdating(true)

        try {
            const response = await updateDiaryEntry(entry.id, {
                watchedAt: editDate,
                timezoneOffsetMinutes: getLocalTimezoneOffsetMinutes()
            })
            const updated = response.data?.data

            if (!updated?.id) {
                throw new Error("Unexpected response from diary service")
            }

            notify("Viewing date updated.", { variant: "success" })
            setEditing(false)
            setEditError("")

            await onChanged?.({ type: "updated", entry: updated })
        } catch (error) {
            setEditError(
                error.response?.status === 404
                    ? "This diary entry no longer exists."
                    : error.response?.data?.message
                    || "Unable to update this viewing. Please try again."
            )
        } finally {
            setUpdating(false)
        }
    }

    const handleDelete = async () => {
        if (busy) return

        setDeleting(true)

        try {
            await deleteDiaryEntry(entry.id)

            setConfirmDelete(false)
            setRemoved(true)
            notify("Viewing removed from your diary.", { variant: "info" })

            await onChanged?.({ type: "deleted", entryId: entry.id })
        } catch (error) {
            if (error.response?.status === 404) {
                setConfirmDelete(false)
                setRemoved(true)
                notify("This diary entry no longer exists.", { variant: "info" })
                await onChanged?.({ type: "refresh", entryId: entry.id })
            } else {
                notify(
                    error.response?.data?.message
                    || "Unable to remove this viewing. Please try again.",
                    { variant: "error" }
                )
            }
        } finally {
            setDeleting(false)
        }
    }

    return (
        <li
            className={
                `Diary-Row${editing ? " is-editing" : ""}${confirmDelete ? " is-confirming" : ""}`
            }
        >
            <Link
                to={detailPath}
                className="Diary-Row-PosterLink"
                tabIndex={-1}
                aria-hidden="true"
            >
                <DiaryPoster
                    src={entry.posterUrl}
                    mediaType={mediaType}
                    className="Diary-Row-Poster"
                />
            </Link>

            <div className="Diary-Row-Main">
                <div className="Diary-Row-Head">
                    <Link to={detailPath} className="Diary-Row-Title">
                        {title}
                    </Link>

                    {
                        releaseYear && (
                            <span className="Diary-Row-Year">{releaseYear}</span>
                        )
                    }
                </div>

                <div className="Diary-Row-Meta">
                    <span className={`Diary-TypeTag Diary-TypeTag--${mediaType}`}>
                        {mediaType === "tv" ? <TvIcon /> : <FilmIcon />}
                        {getMediaTypeLabel(mediaType)}
                    </span>

                    <span className="Diary-Row-Date">
                        <CalendarIcon />
                        {formattedDate}
                    </span>

                    <span
                        className={
                            `Diary-WatchTag${entry.isRewatch ? " is-rewatch" : ""}`
                        }
                    >
                        {entry.isRewatch && <RewatchIcon />}
                        {getWatchBadgeLabel(entry)}
                    </span>

                    {
                        Number.isFinite(titleWatchCount) && titleWatchCount > 1 && (
                            <span className="Diary-Row-Total">
                                {titleWatchCount} viewings of this title
                            </span>
                        )
                    }
                </div>
            </div>

            {
                !editing && !confirmDelete && (
                    <div className="Diary-Row-Actions">
                        <button
                            type="button"
                            className="Diary-Row-Action"
                            onClick={startEdit}
                            disabled={busy}
                            aria-label={`Edit viewing date for ${title} (${formattedDate})`}
                            title="Edit viewing date"
                        >
                            <PencilIcon />
                        </button>

                        <button
                            type="button"
                            className="Diary-Row-Action Diary-Row-Action--danger"
                            onClick={() => {
                                if (busy) return

                                setConfirmDelete(true)
                                setEditing(false)
                                setEditError("")
                            }}
                            disabled={busy}
                            aria-label={`Delete viewing of ${title} from ${formattedDate}`}
                            title="Delete viewing"
                        >
                            <TrashIcon />
                        </button>
                    </div>
                )
            }

            {
                editing && (
                    <form
                        className="Diary-Row-Panel Diary-Row-Edit"
                        onSubmit={handleUpdate}
                        onKeyDown={(event) => {
                            if (event.key === "Escape" && !updating) {
                                event.stopPropagation()
                                cancelEdit()
                            }
                        }}
                        noValidate
                    >
                        <label htmlFor={editInputId} className="Diary-Row-PanelLabel">
                            Edit date · {getWatchBadgeLabel(entry)}
                        </label>

                        <div className="Diary-Row-EditRow">
                            <input
                                id={editInputId}
                                type="date"
                                value={editDate}
                                max={today}
                                onChange={(event) => {
                                    setEditDate(event.target.value)
                                    if (editError) setEditError("")
                                }}
                                disabled={updating}
                                aria-invalid={Boolean(editError)}
                                aria-describedby={editError ? editErrorId : undefined}
                                autoFocus
                            />

                            <button
                                type="submit"
                                className="Button Button--primary Button--sm"
                                disabled={updating}
                            >
                                {updating ? "Saving..." : "Save"}
                            </button>

                            <button
                                type="button"
                                className="Button Button--ghost Button--sm"
                                onClick={cancelEdit}
                                disabled={updating}
                            >
                                Cancel
                            </button>
                        </div>

                        {
                            editError && (
                                <p id={editErrorId} className="Diary-Row-Error" role="alert">
                                    {editError}
                                </p>
                            )
                        }
                    </form>
                )
            }

            {
                confirmDelete && (
                    <div
                        className="Diary-Row-Panel Diary-Row-Confirm"
                        role="group"
                        aria-label={`Confirm deleting viewing from ${formattedDate}`}
                        onKeyDown={(event) => {
                            if (event.key === "Escape" && !deleting) {
                                event.stopPropagation()
                                setConfirmDelete(false)
                            }
                        }}
                    >
                        <span className="Diary-Row-PanelLabel">
                            Delete viewing from {formattedDate}?
                        </span>

                        <div className="Diary-Row-ConfirmActions">
                            <button
                                type="button"
                                className="Button Button--danger Button--sm"
                                onClick={handleDelete}
                                disabled={deleting}
                            >
                                {deleting ? "Removing..." : "Delete"}
                            </button>

                            <button
                                type="button"
                                className="Button Button--ghost Button--sm"
                                onClick={() => setConfirmDelete(false)}
                                disabled={deleting}
                                autoFocus
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                )
            }
        </li>
    )
}

export default DiaryEntryRow
