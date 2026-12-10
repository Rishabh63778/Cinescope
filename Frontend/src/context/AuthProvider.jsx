import {
    useCallback,
    useEffect,
    useMemo,
    useState
} from "react"
import api from "../api/axios.js"
import { clearStoredAuthData } from "../utils/user.js"
import { AuthContext } from "./authContext.js"

const getResponseUser = (response) => {
    const payload = response?.data?.data

    if (!payload) return null

    return payload.user || payload
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const interceptorId = api.interceptors.response.use(
            (response) => response,
            (error) => {
                const requestUrl = error.config?.url || ""
                const refreshFailedWithAuthError = (
                    requestUrl.includes("/users/refresh")
                    && error.response?.status === 401
                )

                if (refreshFailedWithAuthError) {
                    setUser(null)
                }

                return Promise.reject(error)
            }
        )

        return () => {
            api.interceptors.response.eject(interceptorId)
        }
    }, [])

    useEffect(() => {
        let cancelled = false

        const fetchcurrentuser = async () => {
            try {
                const response = await api.get("/api/auth/me")

                if (!cancelled) {
                    setUser(getResponseUser(response))
                }
            } catch (error) {
                if (!cancelled && error.response?.status === 401) {
                    setUser(null)
                }
            } finally {
                if (!cancelled) {
                    setLoading(false)
                }
            }
        }

        fetchcurrentuser()

        return () => {
            cancelled = true
        }
    }, [])

    const login = useCallback(async (credentials) => {
        const response = await api.post("/users/login", credentials)
        const nextUser = getResponseUser(response)

        setUser(nextUser)
        return nextUser
    }, [])

    const refreshUser = useCallback(async () => {
        try {
            const response = await api.get("/api/auth/me")
            const nextUser = getResponseUser(response)

            setUser(nextUser)
            return nextUser
        } catch (error) {
            if (error.response?.status === 401) {
                setUser(null)
            }

            return null
        }
    }, [])

    const updateUser = useCallback((nextUser) => {
        setUser(nextUser)
    }, [])

    const logout = useCallback(async () => {
        try {
            await api.post("/users/logout")
        } catch {
            // The local session is cleared even if the server session has
            // already expired. The API interceptor refreshes an expired
            // access token before retrying the logout request.
        } finally {
            setUser(null)
            clearStoredAuthData()
        }
    }, [])

    const value = useMemo(() => ({
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        logout,
        refreshUser,
        updateUser
    }), [user, loading, login, logout, refreshUser, updateUser])

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    )
}
