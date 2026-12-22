import api from "./axios.js"

export const fetchDiaryEntries = ({ type = "all", sort = "newest", page = 1, limit = 20, signal } = {}) => {
    const params = { sort, page, limit }

    if (type && type !== "all") {
        params.type = type
    }

    return api.get("/diary", { params, signal })
}

export const createDiaryEntry = (payload) => api.post("/diary", payload)

export const fetchDiaryStatus = (tmdbId, mediaType = "movie", config = {}) => (
    api.get("/diary/status", {
        params: { tmdbId, mediaType },
        ...config
    })
)

export const updateDiaryEntry = (entryId, payload) => (
    api.patch(`/diary/${encodeURIComponent(entryId)}`, payload)
)

export const deleteDiaryEntry = (entryId) => (
    api.delete(`/diary/${encodeURIComponent(entryId)}`)
)

export const fetchWatchedTitles = (config = {}) => api.get("/diary/watched", config)

export const fetchDiaryStats = (config = {}) => api.get("/diary/stats", config)

export const fetchMonthlyStats = (year, config = {}) => (
    api.get("/diary/stats/monthly", {
        params: { year },
        ...config
    })
)

export const fetchYearlyStats = (year, config = {}) => (
    api.get("/diary/stats/yearly", {
        params: { year },
        ...config
    })
)
