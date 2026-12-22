import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from "react"
import { fetchWatchedTitles } from "../api/diary.js"
import { getWatchedEntryKey, sortDiaryEntriesDesc } from "../utils/diaryEntries.js"
import { useAuth } from "./useAuth.js"
import { DiaryContext } from "./diaryContext.js"

const EMPTY_MAP = Object.freeze({})

const normalizeMediaType = (value) => (
    value === "tv" ? "tv" : "movie"
)

const toWatchedMap = (items) => {
    const map = {}

    ;(Array.isArray(items) ? items : []).forEach((item) => {
        const mediaType = normalizeMediaType(item?.mediaType)
        const tmdbId = Number(item?.tmdbId)
        const key = getWatchedEntryKey(mediaType, tmdbId)

        if (!key) return

        map[key] = {
            mediaType,
            tmdbId,
            title: item?.title || "Untitled",
            posterUrl: item?.posterUrl || null,
            releaseDate: item?.releaseDate || null,
            watchCount: Number(item?.watchCount) || 0,
            lastWatchedAt: item?.lastWatchedAt || null,
            lastWatchedDate: item?.lastWatchedDate
                || (typeof item?.lastWatchedAt === "string"
                    ? item.lastWatchedAt.slice(0, 10)
                    : null)
        }
    })

    return map
}

export function DiaryProvider({ children }) {
    const { user } = useAuth()
    const userId = user?._id || null

    const [watchedState, setWatchedState] = useState(() => ({
        userId: null,
        map: EMPTY_MAP
    }))
    const [reloadToken, setReloadToken] = useState(0)
    const requestRef = useRef(0)

    useEffect(() => {
        if (!userId) return undefined

        let cancelled = false
        const controller = new AbortController()
        const requestId = requestRef.current + 1

        requestRef.current = requestId

        fetchWatchedTitles({ signal: controller.signal })
            .then((response) => {
                if (cancelled || requestRef.current !== requestId) return

                setWatchedState({
                    userId,
                    map: toWatchedMap(response.data?.data?.items)
                })
            })
            .catch((error) => {
                if (cancelled || requestRef.current !== requestId) return

                if (
                    error.code === "ERR_CANCELED"
                    || error.name === "CanceledError"
                ) {
                    return
                }

                // Keep any locally synced state for this user. On a fresh
                // session a failed load simply means no watched indicators
                // until the next reload; browsing stays unaffected.
                setWatchedState((current) => (
                    current.userId === userId
                        ? current
                        : { userId, map: EMPTY_MAP }
                ))
            })

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [reloadToken, userId])

    const watchedMap = userId && watchedState.userId === userId
        ? watchedState.map
        : EMPTY_MAP
    const loading = Boolean(userId) && watchedState.userId !== userId

    const getWatchedInfo = useCallback((rawId, rawMediaType = "movie") => {
        const id = Number(rawId)

        if (!Number.isFinite(id)) return null

        return watchedMap[getWatchedEntryKey(rawMediaType, id)] || null
    }, [watchedMap])

    const isWatched = useCallback((rawId, rawMediaType = "movie") => (
        Boolean(getWatchedInfo(rawId, rawMediaType))
    ), [getWatchedInfo])

    // Keeps card/detail indicators in sync after the dialog or diary page
    // changes a title, without triggering another network request.
    const syncWatchedTitle = useCallback(({
        mediaType,
        tmdbId,
        title,
        posterUrl,
        releaseDate,
        entries = []
    }) => {
        if (!userId) return

        const type = normalizeMediaType(mediaType)
        const id = Number(tmdbId)
        const key = getWatchedEntryKey(type, id)

        if (!key) return

        setWatchedState((current) => {
            const base = current.userId === userId ? current.map : EMPTY_MAP
            const next = { ...base }

            if (!Array.isArray(entries) || entries.length === 0) {
                delete next[key]
            } else {
                const latest = sortDiaryEntriesDesc(entries)[0]

                next[key] = {
                    mediaType: type,
                    tmdbId: id,
                    title: latest?.title || title || next[key]?.title || "Untitled",
                    posterUrl: latest?.posterUrl || posterUrl || next[key]?.posterUrl || null,
                    releaseDate: latest?.releaseDate || releaseDate || next[key]?.releaseDate || null,
                    watchCount: entries.length,
                    lastWatchedAt: latest?.watchedAt || null,
                    lastWatchedDate: latest?.watchedDate || null
                }
            }

            return { userId, map: next }
        })
    }, [userId])

    const refreshWatched = useCallback(() => {
        setReloadToken((current) => current + 1)
    }, [])

    const value = useMemo(() => ({
        watchedMap,
        loading,
        isWatched,
        getWatchedInfo,
        syncWatchedTitle,
        refreshWatched
    }), [
        watchedMap,
        loading,
        isWatched,
        getWatchedInfo,
        syncWatchedTitle,
        refreshWatched
    ])

    return (
        <DiaryContext.Provider value={value}>
            {children}
        </DiaryContext.Provider>
    )
}
