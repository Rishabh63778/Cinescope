import { useState } from "react"
import { Link } from "react-router-dom"
import api from "../api/axios.js"
import AuthShell from "../components/AuthShell.jsx"
import { CheckIcon, LockIcon, MailIcon } from "../components/Icons.jsx"
import {
    EMAIL_ERROR_MESSAGE,
    FORGOT_PASSWORD_SUCCESS_MESSAGE,
    isValidEmail,
    normalizeEmail
} from "../utils/validation.js"

function ForgotPassword() {
    const [email, setEmail] = useState("")
    const [fieldError, setFieldError] = useState("")
    const [error, setError] = useState("")
    const [loading, setLoading] = useState(false)
    const [submitted, setSubmitted] = useState(false)

    const handleChange = (event) => {
        setEmail(event.target.value)
        setError("")

        if (fieldError) {
            setFieldError("")
        }
    }

    const handleSubmit = async (event) => {
        event.preventDefault()

        if (loading) return

        setError("")

        if (!isValidEmail(email)) {
            setFieldError(EMAIL_ERROR_MESSAGE)
            return
        }

        setFieldError("")
        setLoading(true)

        try {
            await api.post("/users/forgot-password", {
                email: normalizeEmail(email)
            })

            setSubmitted(true)
        }
        catch (requestError) {
            const responseData = requestError.response?.data
            const emailError = responseData?.errors?.find(
                (item) => item.field === "email"
            )?.message

            if (emailError) {
                setFieldError(emailError)
            }
            else {
                setError(
                    responseData?.message
                    || "We could not send the reset link right now. Please try again."
                )
            }
        }
        finally {
            setLoading(false)
        }
    }

    const resetForm = () => {
        setSubmitted(false)
        setError("")
        setFieldError("")
    }

    return (
        <AuthShell mode="forgot">
            <header className="Auth-Header">
                <span className="Eyebrow">Password recovery</span>
                <h1>Forgot Your Password?</h1>
                <p>
                    Enter the email address registered with CineScope and we
                    will send you a secure link to reset your password.
                </p>
            </header>

            {
                submitted ? (
                    <div className="Auth-Notice" role="status" aria-live="polite">
                        <span className="Auth-Notice-Icon Auth-Notice-Icon--success">
                            <CheckIcon />
                        </span>

                        <h2>Check your inbox</h2>

                        <p>{FORGOT_PASSWORD_SUCCESS_MESSAGE}</p>

                        <p className="Auth-Notice-Hint">
                            The link expires in 15 minutes. If you do not see
                            the email, check your spam folder.
                        </p>

                        <div className="Auth-Notice-Actions">
                            <Link to="/login" className="Button Button--primary">
                                Back to sign in
                            </Link>

                            <button
                                type="button"
                                className="Button Button--ghost"
                                onClick={resetForm}
                            >
                                Send another link
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        {
                            error && (
                                <p className="Auth-Error" role="alert">
                                    {error}
                                </p>
                            )
                        }

                        <form className="Auth-Form" onSubmit={handleSubmit} noValidate>
                            <label className="Auth-Field" htmlFor="forgot-email">
                                <span>Email address</span>

                                <div className={`Auth-Input${fieldError ? " Auth-Input--invalid" : ""}`}>
                                    <MailIcon className="Auth-Input-Icon" />

                                    <input
                                        id="forgot-email"
                                        type="email"
                                        name="email"
                                        placeholder="you@example.com"
                                        value={email}
                                        onChange={handleChange}
                                        autoComplete="email"
                                        inputMode="email"
                                        autoCapitalize="none"
                                        spellCheck="false"
                                        aria-invalid={fieldError ? "true" : undefined}
                                        aria-describedby={fieldError ? "forgot-email-error" : undefined}
                                        required
                                    />
                                </div>

                                {
                                    fieldError && (
                                        <span
                                            className="Auth-Field-Error"
                                            id="forgot-email-error"
                                            role="alert"
                                        >
                                            {fieldError}
                                        </span>
                                    )
                                }
                            </label>

                            <p className="Auth-Helper">
                                We will only send a reset link if this email is
                                registered to a CineScope account.
                            </p>

                            <button
                                type="submit"
                                className="Button Button--primary Auth-Submit"
                                disabled={loading}
                            >
                                {
                                    loading ? (
                                        <>
                                            <span className="Auth-Spinner" aria-hidden="true" />
                                            Sending reset link...
                                        </>
                                    ) : (
                                        "Send Reset Link"
                                    )
                                }
                            </button>
                        </form>

                        <p className="Auth-Redirect">
                            Remember your password? <Link to="/login">Back to sign in</Link>
                        </p>
                    </>
                )
            }

            <p className="Auth-Secure">
                <LockIcon />
                Secure password recovery
            </p>
        </AuthShell>
    )
}

export default ForgotPassword
