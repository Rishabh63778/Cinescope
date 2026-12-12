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
    const [sessionError, setSessionError] = useState(null)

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
                    setSessionError(null)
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
                    setSessionError(null)
                }
            } catch (error) {
                if (!cancelled) {
                    if (error.response?.status === 401) {
                        // The refresh token is invalid or expired, so this is
                        // a genuine signed-out session.
                        setUser(null)
                        setSessionError(null)
                    } else {
                        // A network or server failure does not mean the
                        // session is invalid. Keep the user signed in and
                        // let protected routes offer a retry.
                        setSessionError(error)
                    }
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
        setSessionError(null)
        return nextUser
    }, [])

    const refreshUser = useCallback(async () => {
        try {
            const response = await api.get("/api/auth/me")
            const nextUser = getResponseUser(response)

            setUser(nextUser)
            setSessionError(null)
            return nextUser
        } catch (error) {
            if (error.response?.status === 401) {
                setUser(null)
                setSessionError(null)
            } else {
                setSessionError(error)
            }

            return null
        }
    }, [])

    const updateUser = useCallback((nextUser) => {
        setUser(nextUser)
    }, [])

    const clearSession = useCallback(() => {
        // Used after a password reset, where the server has already revoked
        // the cookies and another logout request would be redundant.
        setUser(null)
        setSessionError(null)
        clearStoredAuthData()
    }, [])

    const logout = useCallback(async () => {
        try {
            await api.post("/users/logout")
        } catch {
            // The local session is cleared even if the server session has
            // already expired. The API interceptor refreshes an expired
            // access token before retrying the logout request.
        } finally {
            clearSession()
        }
    }, [clearSession])

    const value = useMemo(() => ({
        user,
        loading,
        sessionError,
        isAuthenticated: Boolean(user),
        login,
        logout,
        refreshUser,
        updateUser,
        clearSession
    }), [
        user,
        loading,
        sessionError,
        login,
        logout,
        refreshUser,
        updateUser,
        clearSession
    ])

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    )
}
