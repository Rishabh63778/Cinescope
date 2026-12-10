import { Navigate, useLocation } from "react-router-dom"
import { useAuth } from "../context/useAuth.js"
import SessionRestoreError from "./SessionRestoreError.jsx"

function ProtectedRoute({ children }) {
    const { user, loading, sessionError } = useAuth()
    const location = useLocation()

    if (loading) {
        return (
            <div className="Route-Loading">
                Checking your session...
            </div>
        )
    }

    // A failed session check (network or server error) is not the same as an
    // expired session. Do not send the user to the login page in that case.
    if (!user && sessionError) {
        return <SessionRestoreError />
    }

    if (!user) {
        return (
            <Navigate
                to="/login"
                replace
                state={{ from: `${location.pathname}${location.search}` }}
            />
        )
    }

    return children
}

export default ProtectedRoute
