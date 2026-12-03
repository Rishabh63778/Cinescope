import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ToastContext } from "./toastContext.js"
import "../styles/Toast.css"

const MAX_TOASTS = 4

const ToastIcon = ({ variant }) => {
    if (variant === "error") {
        return (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v5" />
                <path d="M12 16h.01" />
            </svg>
        )
    }

    if (variant === "info") {
        return (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 11v5" />
                <path d="M12 8h.01" />
            </svg>
        )
    }

    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="m8 12.5 2.5 2.5L16 9.5" />
        </svg>
    )
}

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([])
    const idRef = useRef(0)
    const timersRef = useRef(new Map())

    const dismiss = useCallback((id) => {
        const timer = timersRef.current.get(id)

        if (timer) {
            clearTimeout(timer)
            timersRef.current.delete(id)
        }

        setToasts((current) => current.filter((toast) => toast.id !== id))
    }, [])

    const notify = useCallback((message, options = {}) => {
        const {
            variant = "success",
            duration = 3200
        } = options

        const text = String(message || "").trim()

        if (!text) return null

        idRef.current += 1
        const id = idRef.current

        setToasts((current) => (
            [...current, { id, message: text, variant }].slice(-MAX_TOASTS)
        ))

        const timer = setTimeout(() => {
            dismiss(id)
        }, duration)

        timersRef.current.set(id, timer)
        return id
    }, [dismiss])

    useEffect(() => () => {
        timersRef.current.forEach((timer) => clearTimeout(timer))
        timersRef.current.clear()
    }, [])

    const value = useMemo(() => ({ notify, dismiss }), [notify, dismiss])

    return (
        <ToastContext.Provider value={value}>
            {children}

            <div
                className="Toast-Viewport"
                aria-live="polite"
                aria-label="Notifications"
            >
                {
                    toasts.map((toast) => (
                        <div
                            className={`Toast Toast--${toast.variant}`}
                            key={toast.id}
                            role={toast.variant === "error" ? "alert" : "status"}
                        >
                            <span className="Toast-Icon">
                                <ToastIcon variant={toast.variant} />
                            </span>

                            <span className="Toast-Message">{toast.message}</span>

                            <button
                                type="button"
                                className="Toast-Close"
                                onClick={() => dismiss(toast.id)}
                                aria-label="Dismiss notification"
                            >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                                    <path d="m6 6 12 12M18 6 6 18" />
                                </svg>
                            </button>
                        </div>
                    ))
                }
            </div>
        </ToastContext.Provider>
    )
}
