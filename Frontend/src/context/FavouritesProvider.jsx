import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from "react"
import api from "../api/axios.js"
import { useAuth } from "./useAuth.js"
import { FavouritesContext } from "./favouritesContext.js"

const EMPTY_IDS = new Set()

const toFavouriteIds = (entries) => new Set(
    (Array.isArray(entries) ? entries : [])
        .map((entry) => Number(entry?.id))
        .filter(Number.isFinite)
)

const authRequired = () => {
    const error = new Error("Sign in to save favourites.")
    error.code = "AUTH_REQUIRED"
    return error
}

export function FavouritesProvider({ children }) {
    const { user } = useAuth()
    const userId = user?._id || null

    const [library, setLibrary] = useState(() => ({
        userId: null,
        ids: EMPTY_IDS
    }))
    const [pendingIds, setPendingIds] = useState(() => new Set())

    const requestRef = useRef(0)

    useEffect(() => {
        if (!userId) return undefined

        let cancelled = false
        const controller = new AbortController()
        const requestId = requestRef.current + 1

        requestRef.current = requestId

        api.get("/favourites", { signal: controller.signal })
            .then((response) => {
                if (cancelled || requestRef.current !== requestId) return

                setLibrary({
                    userId,
                    ids: toFavouriteIds(response.data?.data)
                })
            })
            .catch((error) => {
                if (cancelled || requestRef.current !== requestId) return

                // A failed library load should not block browsing; treat it
                // as an empty library until the next session.
                if (
                    error.code === "ERR_CANCELED"
                    || error.name === "CanceledError"
                ) {
                    return
                }

                setLibrary({ userId, ids: EMPTY_IDS })
            })

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [userId])

    const favouriteIds = library.userId === userId
        ? library.ids
        : EMPTY_IDS

    const loading = Boolean(userId) && library.userId !== userId

    const markPending = useCallback((movieId, pending) => {
        setPendingIds((current) => {
            const next = new Set(current)

            if (pending) {
                next.add(movieId)
            } else {
                next.delete(movieId)
            }

            return next
        })
    }, [])

    const toggleFavourite = useCallback(async (rawMovieId) => {
        if (!userId) throw authRequired()

        const movieId = Number(rawMovieId)

        if (!Number.isFinite(movieId)) {
            throw new Error("Invalid movie.")
        }

        if (library.userId !== userId) {
            throw new Error("Your library is still loading. Please try again.")
        }

        const wasFavourite = library.ids.has(movieId)

        markPending(movieId, true)
        setLibrary((current) => {
            const base = current.userId === userId ? current.ids : EMPTY_IDS
            const next = new Set(base)

            if (wasFavourite) {
                next.delete(movieId)
            } else {
                next.add(movieId)
            }

            return { userId, ids: next }
        })

        try {
            if (wasFavourite) {
                await api.delete(`/favourites/${movieId}`)
            } else {
                await api.post("/favourites", { movieId })
            }

            return !wasFavourite
        } catch (error) {
            setLibrary((current) => {
                if (current.userId !== userId) return current

                const next = new Set(current.ids)

                if (wasFavourite) {
                    next.add(movieId)
                } else {
                    next.delete(movieId)
                }

                return { userId, ids: next }
            })

            throw error
        } finally {
            markPending(movieId, false)
        }
    }, [library, markPending, userId])

    const removeFavourite = useCallback(async (rawMovieId) => {
        if (!userId) throw authRequired()

        const movieId = Number(rawMovieId)

        if (!Number.isFinite(movieId)) {
            throw new Error("Invalid movie.")
        }

        markPending(movieId, true)

        try {
            await api.delete(`/favourites/${movieId}`)

            setLibrary((current) => {
                if (current.userId !== userId) return current

                const next = new Set(current.ids)
                next.delete(movieId)
                return { userId, ids: next }
            })

            return true
        } finally {
            markPending(movieId, false)
        }
    }, [markPending, userId])

    const isFavourite = useCallback((rawMovieId) => {
        return favouriteIds.has(Number(rawMovieId))
    }, [favouriteIds])

    const isPending = useCallback((rawMovieId) => {
        return pendingIds.has(Number(rawMovieId))
    }, [pendingIds])

    const value = useMemo(() => ({
        favouriteIds,
        loading,
        isFavourite,
        isPending,
        toggleFavourite,
        removeFavourite
    }), [
        favouriteIds,
        loading,
        isFavourite,
        isPending,
        toggleFavourite,
        removeFavourite
    ])

    return (
        <FavouritesContext.Provider value={value}>
            {children}
        </FavouritesContext.Provider>
    )
}
