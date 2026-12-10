import { useState } from "react"
import { useAuth } from "../context/useAuth.js"

function SessionRestoreError() {
    const { refreshUser } = useAuth()
    const [retrying, setRetrying] = useState(false)

    const handleRetry = async () => {
        if (retrying) return

        setRetrying(true)

        try {
            await refreshUser()
        } finally {
            setRetrying(false)
        }
    }

    return (
        <div className="Route-Loading">
            <div className="Route-Loading-Message" role="alert">
                <p>
                    We couldn&apos;t verify your session. Check your connection
                    and try again.
                </p>

                <button
                    type="button"
                    className="Button Button--primary"
                    onClick={handleRetry}
                    disabled={retrying}
                >
                    {retrying ? "Checking..." : "Try again"}
                </button>
            </div>
        </div>
    )
}

export default SessionRestoreError
