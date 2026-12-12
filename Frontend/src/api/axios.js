import axios from "axios"

const baseURL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:3000").replace(/\/$/, "")

const api = axios.create({
    baseURL,
    withCredentials: true
})

// These endpoints must never trigger a refresh-and-retry cycle. A failed
// login is a bad credential, and retrying the refresh endpoint would recurse.
const AUTH_ENDPOINTS = [
    "/users/login",
    "/users/register",
    "/users/refresh",
    "/users/forgot-password",
    "/users/reset-password"
]

let refreshPromise = null

const refreshSession = () => {
    if (!refreshPromise) {
        refreshPromise = api.post("/users/refresh")
            .finally(() => {
                refreshPromise = null
            })
    }

    return refreshPromise
}

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config
        const requestUrl = originalRequest?.url || ""
        const isAuthEndpoint = AUTH_ENDPOINTS.some(
            (endpoint) => requestUrl.includes(endpoint)
        )

        if (
            error.response?.status !== 401
            || !originalRequest
            || originalRequest._retry
            || isAuthEndpoint
        ) {
            return Promise.reject(error)
        }

        originalRequest._retry = true

        try {
            // Concurrent 401 responses share one refresh request so the
            // rotating refresh token is not consumed twice.
            await refreshSession()
        } catch (refreshError) {
            return Promise.reject(refreshError)
        }

        return api(originalRequest)
    }
)

export default api
