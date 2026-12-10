import { Navigate, useLocation } from "react-router-dom"
import { useAuth } from "../context/useAuth.js"
import SessionRestoreError from "./SessionRestoreError.jsx"

function PublicOnlyRoute({ children }) {
    const { user, loading, sessionError } = useAuth()
    const location = useLocation()

    if (loading) {
        return (
            <div className="Route-Loading">
                Checking your session...
            </div>
        )
    }

    if (!user && sessionError) {
        return <SessionRestoreError />
    }

    if (user) {
        return (
            <Navigate
                to={location.state?.from || "/home"}
                replace
            />
        )
    }

    return children
}

export default PublicOnlyRoute
