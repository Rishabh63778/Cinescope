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

const EMPTY_KEYS = new Set()

const normalizeMediaType = (value) => (
    value === "tv" ? "tv" : "movie"
)

const getFavouriteKey = (id, mediaType = "movie") => (
    `${normalizeMediaType(mediaType)}:${Number(id)}`
)

const toFavouriteKeys = (entries) => new Set(
    (Array.isArray(entries) ? entries : [])
        .map((entry) => {
            const id = Number(entry?.id)

            if (!Number.isFinite(id)) return null

            return getFavouriteKey(id, entry?.mediaType)
        })
        .filter(Boolean)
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
        keys: EMPTY_KEYS
    }))
    const [pendingKeys, setPendingKeys] = useState(() => new Set())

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
                    keys: toFavouriteKeys(response.data?.data)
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

                setLibrary({ userId, keys: EMPTY_KEYS })
            })

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [userId])

    const favouriteKeys = library.userId === userId
        ? library.keys
        : EMPTY_KEYS

    const loading = Boolean(userId) && library.userId !== userId

    const markPending = useCallback((key, pending) => {
        setPendingKeys((current) => {
            const next = new Set(current)

            if (pending) {
                next.add(key)
            } else {
                next.delete(key)
            }

            return next
        })
    }, [])

    const toggleFavourite = useCallback(async (rawId, rawMediaType = "movie") => {
        if (!userId) throw authRequired()

        const id = Number(rawId)
        const mediaType = normalizeMediaType(rawMediaType)

        if (!Number.isFinite(id)) {
            throw new Error("Invalid title.")
        }

        if (library.userId !== userId) {
            throw new Error("Your library is still loading. Please try again.")
        }

        const key = getFavouriteKey(id, mediaType)
        const wasFavourite = library.keys.has(key)

        markPending(key, true)
        setLibrary((current) => {
            const base = current.userId === userId ? current.keys : EMPTY_KEYS
            const next = new Set(base)

            if (wasFavourite) {
                next.delete(key)
            } else {
                next.add(key)
            }

            return { userId, keys: next }
        })

        try {
            if (wasFavourite) {
                await api.delete(`/favourites/${mediaType}/${id}`)
            } else {
                await api.post("/favourites", { movieId: id, mediaType })
            }

            return !wasFavourite
        } catch (error) {
            setLibrary((current) => {
                if (current.userId !== userId) return current

                const next = new Set(current.keys)

                if (wasFavourite) {
                    next.add(key)
                } else {
                    next.delete(key)
                }

                return { userId, keys: next }
            })

            throw error
        } finally {
            markPending(key, false)
        }
    }, [library, markPending, userId])

    const removeFavourite = useCallback(async (rawId, rawMediaType = "movie") => {
        if (!userId) throw authRequired()

        const id = Number(rawId)
        const mediaType = normalizeMediaType(rawMediaType)

        if (!Number.isFinite(id)) {
            throw new Error("Invalid title.")
        }

        const key = getFavouriteKey(id, mediaType)

        markPending(key, true)

        try {
            await api.delete(`/favourites/${mediaType}/${id}`)

            setLibrary((current) => {
                if (current.userId !== userId) return current

                const next = new Set(current.keys)
                next.delete(key)
                return { userId, keys: next }
            })

            return true
        } finally {
            markPending(key, false)
        }
    }, [markPending, userId])

    const isFavourite = useCallback((rawId, rawMediaType = "movie") => {
        return favouriteKeys.has(getFavouriteKey(rawId, rawMediaType))
    }, [favouriteKeys])

    const isPending = useCallback((rawId, rawMediaType = "movie") => {
        return pendingKeys.has(getFavouriteKey(rawId, rawMediaType))
    }, [pendingKeys])

    const value = useMemo(() => ({
        favouriteKeys,
        loading,
        isFavourite,
        isPending,
        toggleFavourite,
        removeFavourite
    }), [
        favouriteKeys,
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
