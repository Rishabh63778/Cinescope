import {
    useCallback,
    useEffect,
    useId,
    useRef,
    useState
} from "react"
import { createPortal } from "react-dom"
import {
    createDiaryEntry,
    deleteDiaryEntry,
    fetchDiaryStatus,
    updateDiaryEntry
} from "../api/diary.js"
import { useDiary } from "../context/useDiary.js"
import { useToast } from "../context/useToast.js"
import {
    annotateEntriesLocally,
    getMediaTypeLabel,
    getWatchBadgeLabel,
    sortDiaryEntriesDesc
} from "../utils/diaryEntries.js"
import {
    formatWatchedDateLocal,
    getLocalTimezoneOffsetMinutes,
    getLocalToday,
    toWatchedDateInput,
    validateWatchedDateInput
} from "../utils/diaryDates.js"
import {
    BookOpenIcon,
    CalendarIcon,
    CheckIcon,
    CloseIcon,
    FilmIcon,
    PencilIcon,
    RewatchIcon,
    TrashIcon,
    TvIcon
} from "./Icons.jsx"
import "../styles/WatchDialog.css"

const normalizeMediaType = (value) => (
    value === "tv" ? "tv" : "movie"
)

function WatchDialog({
    open,
    onClose,
    mediaId,
    mediaType = "movie",
    title = "",
    posterUrl = null,
    releaseDate = null,
    onChanged
}) {
    const normalizedType = normalizeMediaType(mediaType)
    const tmdbId = Number(mediaId)
    const { syncWatchedTitle } = useDiary()
    const { notify } = useToast()

    const titleId = useId()
    const dateInputId = useId()
    const createErrorId = useId()

    const dialogRef = useRef(null)
    const previouslyFocusedRef = useRef(null)
    const closeRef = useRef(() => {})

    const [entries, setEntries] = useState([])
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState("")
    const [reloadToken, setReloadToken] = useState(0)

    const [date, setDate] = useState(() => getLocalToday())
    const [createError, setCreateError] = useState("")
    const [saving, setSaving] = useState(false)

    const [editingId, setEditingId] = useState(null)
    const [editDate, setEditDate] = useState("")
    const [editError, setEditError] = useState("")
    const [updating, setUpdating] = useState(false)

    const [confirmDeleteId, setConfirmDeleteId] = useState(null)
    const [deletingId, setDeletingId] = useState(null)

    const today = getLocalToday()
    const busy = saving || updating || Boolean(deletingId)
    const displayTitle = entries[0]?.title || title || "Untitled"
    const dialogPoster = entries[0]?.posterUrl || posterUrl

    const closeDialog = useCallback(() => {
        if (busy) return

        onClose?.()
    }, [busy, onClose])

    useEffect(() => {
        closeRef.current = closeDialog
    }, [closeDialog])

    useEffect(() => {
        if (!open || !Number.isFinite(tmdbId)) return undefined

        let cancelled = false
        const controller = new AbortController()

        fetchDiaryStatus(tmdbId, normalizedType, { signal: controller.signal })
            .then((response) => {
                if (cancelled) return

                const list = Array.isArray(response.data?.data?.entries)
                    ? response.data.data.entries
                    : []

                setEntries(sortDiaryEntriesDesc(list))
                setLoadError("")
            })
            .catch((error) => {
                if (cancelled) return

                if (
                    error.code === "ERR_CANCELED"
                    || error.name === "CanceledError"
                ) {
                    return
                }

                setLoadError(
                    error.response?.data?.message
                    || "Unable to load your diary for this title."
                )
            })
            .finally(() => {
                if (!cancelled) setLoading(false)
            })

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [mediaId, mediaType, normalizedType, open, reloadToken, tmdbId])

    // Scroll lock, initial focus, Escape handling and a focus trap.
    useEffect(() => {
        if (!open) return undefined

        previouslyFocusedRef.current = document.activeElement

        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = "hidden"

        const timer = window.setTimeout(() => {
            const root = dialogRef.current

            if (!root) return

            const target = root.querySelector("[data-autofocus]") || root
            target?.focus?.()
        }, 30)

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                event.preventDefault()
                closeRef.current?.()
                return
            }

            if (event.key !== "Tab") return

            const root = dialogRef.current

            if (!root) return

            const focusables = Array.from(
                root.querySelectorAll(
                    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
                )
            ).filter((element) => element.getClientRects().length > 0)

            if (focusables.length === 0) {
                event.preventDefault()
                root.focus()
                return
            }

            const first = focusables[0]
            const last = focusables[focusables.length - 1]

            if (
                event.shiftKey
                && (document.activeElement === first || document.activeElement === root)
            ) {
                event.preventDefault()
                last.focus()
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault()
                first.focus()
            }
        }

        document.addEventListener("keydown", handleKeyDown)

        return () => {
            window.clearTimeout(timer)
            document.removeEventListener("keydown", handleKeyDown)
            document.body.style.overflow = previousOverflow

            const previous = previouslyFocusedRef.current

            if (previous && typeof previous.focus === "function" && document.contains(previous)) {
                window.setTimeout(() => previous.focus(), 0)
            }
        }
    }, [open])

    const syncProvider = (nextEntries) => {
        syncWatchedTitle({
            mediaType: normalizedType,
            tmdbId,
            title: nextEntries[0]?.title || displayTitle,
            posterUrl: nextEntries[0]?.posterUrl || posterUrl,
            releaseDate: nextEntries[0]?.releaseDate || releaseDate,
            entries: nextEntries
        })
    }

    const handleCreate = async (event) => {
        event.preventDefault()

        if (busy || loading) return

        const validationError = validateWatchedDateInput(date, today)

        if (validationError) {
            setCreateError(validationError)
            return
        }

        setCreateError("")
        setSaving(true)

        const isRewatch = entries.length > 0

        try {
            const response = await createDiaryEntry({
                mediaType: normalizedType,
                tmdbId,
                watchedAt: date,
                timezoneOffsetMinutes: getLocalTimezoneOffsetMinutes()
            })
            const created = response.data?.data

            if (!created?.id) {
                throw new Error("Unexpected response from diary service")
            }

            const nextEntries = annotateEntriesLocally([...entries, created])

            setEntries(nextEntries)
            setDate(getLocalToday())
            syncProvider(nextEntries)

            const entryTitle = created.title || displayTitle
            notify(
                isRewatch
                    ? `Rewatch added for ${entryTitle}.`
                    : `${entryTitle} added to your diary.`,
                { variant: "success" }
            )

            onChanged?.({
                type: "created",
                entry: created,
                entries: nextEntries
            })
        } catch (error) {
            setCreateError(
                error.response?.status === 401
                    ? "Your session expired. Please sign in again."
                    : error.response?.data?.message
                    || "Unable to save this viewing. Please try again."
            )
        } finally {
            setSaving(false)
        }
    }

    const startEdit = (entry) => {
        setEditingId(entry.id)
        setEditDate(toWatchedDateInput(entry, today))
        setEditError("")
        setConfirmDeleteId(null)
    }

    const cancelEdit = () => {
        setEditingId(null)
        setEditDate("")
        setEditError("")
    }

    const handleUpdate = async (entryId) => {
        if (busy) return

        const validationError = validateWatchedDateInput(editDate, today)

        if (validationError) {
            setEditError(validationError)
            return
        }

        setEditError("")
        setUpdating(true)

        try {
            const response = await updateDiaryEntry(entryId, {
                watchedAt: editDate,
                timezoneOffsetMinutes: getLocalTimezoneOffsetMinutes()
            })
            const updated = response.data?.data

            if (!updated?.id) {
                throw new Error("Unexpected response from diary service")
            }

            const nextEntries = annotateEntriesLocally(
                entries.map((entry) => (
                    entry.id === entryId ? { ...entry, ...updated } : entry
                ))
            )

            setEntries(nextEntries)
            setEditingId(null)
            setEditError("")
            syncProvider(nextEntries)

            notify("Viewing date updated.", { variant: "success" })

            onChanged?.({
                type: "updated",
                entry: updated,
                entries: nextEntries
            })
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

    const handleDelete = async (entryId) => {
        if (deletingId) return

        setDeletingId(entryId)

        try {
            await deleteDiaryEntry(entryId)

            const nextEntries = annotateEntriesLocally(
                entries.filter((entry) => entry.id !== entryId)
            )

            setEntries(nextEntries)
            setConfirmDeleteId(null)
            syncProvider(nextEntries)

            notify(
                nextEntries.length > 0
                    ? "Viewing removed from your diary."
                    : `${displayTitle} removed from your diary.`,
                { variant: "info" }
            )

            onChanged?.({
                type: "deleted",
                entryId,
                entries: nextEntries
            })
        } catch (error) {
            setConfirmDeleteId(null)
            notify(
                error.response?.data?.message
                || "Unable to remove this viewing. Please try again.",
                { variant: "error" }
            )
        } finally {
            setDeletingId(null)
        }
    }

    if (!open) return null

    return createPortal(
        <div
            className="Watch-Dialog-Overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    closeDialog()
                }
            }}
        >
            <div
                ref={dialogRef}
                className="Watch-Dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
            >
                <header className="Watch-Dialog-Header">
                    <div className="Watch-Dialog-Poster" aria-hidden="true">
                        {
                            dialogPoster ? (
                                <img src={dialogPoster} alt="" />
                            ) : normalizedType === "tv" ? (
                                <TvIcon />
                            ) : (
                                <FilmIcon />
                            )
                        }
                    </div>

                    <div className="Watch-Dialog-Heading">
                        <span className="Eyebrow">
                            {getMediaTypeLabel(normalizedType)} diary
                        </span>
                        <h2 id={titleId}>{displayTitle}</h2>
                        <p>
                            {
                                loading
                                    ? "Checking your viewing history..."
                                    : entries.length > 0
                                        ? `Watched ${entries.length} ${entries.length === 1 ? "time" : "times"} · private to you`
                                        : "Private to you · log when you watched it"
                            }
                        </p>
                    </div>

                    <button
                        type="button"
                        className="Watch-Dialog-Close"
                        onClick={closeDialog}
                        disabled={busy}
                        aria-label="Close diary dialog"
                    >
                        <CloseIcon />
                    </button>
                </header>

                <div className="Watch-Dialog-Body">
                    {
                        loading ? (
                            <div className="Watch-Dialog-Skeleton" aria-label="Loading diary entries">
                                <div className="Skeleton-Block Watch-Dialog-Skeleton-Row" />
                                <div className="Skeleton-Block Watch-Dialog-Skeleton-Row" />
                            </div>
                        ) : loadError ? (
                            <div className="Watch-Dialog-Error-State" role="alert">
                                <p>{loadError}</p>
                                <button
                                    type="button"
                                    className="Button Button--ghost Button--sm"
                                    onClick={() => {
                                        setLoading(true)
                                        setLoadError("")
                                        setReloadToken((current) => current + 1)
                                    }}
                                >
                                    Try again
                                </button>
                            </div>
                        ) : (
                            <>
                                <form
                                    className="Watch-Dialog-Form"
                                    onSubmit={handleCreate}
                                    noValidate
                                >
                                    <div className="Watch-Dialog-Field">
                                        <label htmlFor={dateInputId}>
                                            {entries.length > 0
                                                ? "Date of this rewatch"
                                                : "Date watched"}
                                        </label>

                                        <div className="Watch-Dialog-DateRow">
                                            <span className="Watch-Dialog-DateWrap">
                                                <CalendarIcon />
                                                <input
                                                    id={dateInputId}
                                                    type="date"
                                                    value={date}
                                                    max={today}
                                                    onChange={(event) => {
                                                        setDate(event.target.value)
                                                        if (createError) setCreateError("")
                                                    }}
                                                    disabled={busy}
                                                    aria-invalid={Boolean(createError)}
                                                    aria-describedby={createError ? createErrorId : undefined}
                                                    data-autofocus
                                                />
                                            </span>

                                            <button
                                                type="submit"
                                                className="Button Button--primary Watch-Dialog-Primary"
                                                disabled={busy}
                                            >
                                                {
                                                    entries.length > 0
                                                        ? <RewatchIcon />
                                                        : <CheckIcon />
                                                }
                                                {
                                                    saving
                                                        ? "Saving..."
                                                        : entries.length > 0
                                                            ? "Add rewatch"
                                                            : "Mark as watched"
                                                }
                                            </button>
                                        </div>

                                        {
                                            createError && (
                                                <p
                                                    id={createErrorId}
                                                    className="Watch-Dialog-Error"
                                                    role="alert"
                                                >
                                                    {createError}
                                                </p>
                                            )
                                        }

                                        <p className="Watch-Dialog-Hint">
                                            Pick today or any past date. You can edit or remove entries later.
                                        </p>
                                    </div>
                                </form>

                                <section
                                    className="Watch-Dialog-History"
                                    aria-label="Viewing history"
                                >
                                    <div className="Watch-Dialog-History-Head">
                                        <h3>Viewing history</h3>
                                        {
                                            entries.length > 0 && (
                                                <span>
                                                    {entries.length} {entries.length === 1 ? "entry" : "entries"}
                                                </span>
                                            )
                                        }
                                    </div>

                                    {
                                        entries.length === 0 ? (
                                            <p className="Watch-Dialog-Empty">
                                                <BookOpenIcon />
                                                No viewings logged yet. Save a date to add this
                                                title to your diary and statistics.
                                            </p>
                                        ) : (
                                            <ul className="Watch-Dialog-List">
                                                {
                                                    entries.map((entry) => {
                                                        const isEditing = editingId === entry.id
                                                        const isConfirming = confirmDeleteId === entry.id
                                                        const isDeleting = deletingId === entry.id
                                                        const editInputId = `watch-edit-${entry.id}`
                                                        const editErrorId = `watch-edit-error-${entry.id}`

                                                        return (
                                                            <li
                                                                key={entry.id}
                                                                className={`Watch-Dialog-Entry${isEditing ? " is-editing" : ""}`}
                                                            >
                                                                {
                                                                    isEditing ? (
                                                                        <div className="Watch-Dialog-Edit">
                                                                            <label
                                                                                htmlFor={editInputId}
                                                                                className="Watch-Dialog-EditLabel"
                                                                            >
                                                                                Edit date · {getWatchBadgeLabel(entry)}
                                                                            </label>

                                                                            <div className="Watch-Dialog-EditRow">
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
                                                                                    type="button"
                                                                                    className="Button Button--primary Button--sm"
                                                                                    onClick={() => handleUpdate(entry.id)}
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
                                                                                    <p
                                                                                        id={editErrorId}
                                                                                        className="Watch-Dialog-Error"
                                                                                        role="alert"
                                                                                    >
                                                                                        {editError}
                                                                                    </p>
                                                                                )
                                                                            }
                                                                        </div>
                                                                    ) : (
                                                                        <>
                                                                            <div className="Watch-Dialog-EntryMain">
                                                                                <span
                                                                                    className={`Watch-Dialog-Badge${entry.isRewatch ? " is-rewatch" : ""}`}
                                                                                >
                                                                                    {getWatchBadgeLabel(entry)}
                                                                                </span>

                                                                                <span className="Watch-Dialog-EntryDate">
                                                                                    {formatWatchedDateLocal(entry.watchedDate, { weekday: "short" })}
                                                                                </span>
                                                                            </div>

                                                                            {
                                                                                isConfirming ? (
                                                                                    <div
                                                                                        className="Watch-Dialog-Confirm"
                                                                                        role="group"
                                                                                        aria-label={`Confirm deleting viewing from ${formatWatchedDateLocal(entry.watchedDate)}`}
                                                                                    >
                                                                                        <span>Delete this viewing?</span>

                                                                                        <button
                                                                                            type="button"
                                                                                            className="Button Button--danger Button--sm"
                                                                                            onClick={() => handleDelete(entry.id)}
                                                                                            disabled={isDeleting}
                                                                                        >
                                                                                            {isDeleting ? "Removing..." : "Delete"}
                                                                                        </button>

                                                                                        <button
                                                                                            type="button"
                                                                                            className="Button Button--ghost Button--sm"
                                                                                            onClick={() => setConfirmDeleteId(null)}
                                                                                            disabled={isDeleting}
                                                                                        >
                                                                                            Cancel
                                                                                        </button>
                                                                                    </div>
                                                                                ) : (
                                                                                    <div className="Watch-Dialog-EntryActions">
                                                                                        <button
                                                                                            type="button"
                                                                                            className="Watch-Dialog-Action"
                                                                                            onClick={() => startEdit(entry)}
                                                                                            disabled={busy}
                                                                                            aria-label={`Edit viewing date ${formatWatchedDateLocal(entry.watchedDate)} (${getWatchBadgeLabel(entry)})`}
                                                                                            title="Edit date"
                                                                                        >
                                                                                            <PencilIcon />
                                                                                        </button>

                                                                                        <button
                                                                                            type="button"
                                                                                            className="Watch-Dialog-Action Watch-Dialog-Action--danger"
                                                                                            onClick={() => {
                                                                                                setConfirmDeleteId(entry.id)
                                                                                                setEditingId(null)
                                                                                                setEditError("")
                                                                                            }}
                                                                                            disabled={busy}
                                                                                            aria-label={`Delete viewing from ${formatWatchedDateLocal(entry.watchedDate)} (${getWatchBadgeLabel(entry)})`}
                                                                                            title="Delete viewing"
                                                                                        >
                                                                                            <TrashIcon />
                                                                                        </button>
                                                                                    </div>
                                                                                )
                                                                            }
                                                                        </>
                                                                    )
                                                                }
                                                            </li>
                                                        )
                                                    })
                                                }
                                            </ul>
                                        )
                                    }
                                </section>
                            </>
                        )
                    }
                </div>
            </div>
        </div>,
        document.body
    )
}

export default WatchDialog
