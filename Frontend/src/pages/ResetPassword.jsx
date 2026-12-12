import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import api from "../api/axios.js"
import AuthShell from "../components/AuthShell.jsx"
import {
    EyeIcon,
    EyeOffIcon,
    InfoIcon,
    LockIcon
} from "../components/Icons.jsx"
import { useAuth } from "../context/useAuth.js"
import {
    PASSWORD_MIN_LENGTH,
    PASSWORD_RESET_SUCCESS_MESSAGE,
    PASSWORD_RESET_TOKEN_INVALID_MESSAGE,
    getPasswordResetFieldErrors,
    getUpdatedPasswordResetFieldErrors,
    isValidPasswordResetToken
} from "../utils/validation.js"

function ResetPassword() {
    const { token } = useParams()
    const navigate = useNavigate()
    const { clearSession } = useAuth()

    const hasValidTokenShape = isValidPasswordResetToken(token)

    const [verification, setVerification] = useState({
        token: hasValidTokenShape ? token : null,
        status: hasValidTokenShape ? "checking" : "invalid",
        error: ""
    })
    const [checkAttempt, setCheckAttempt] = useState(0)

    // If the token in the URL changes while this component stays mounted,
    // treat the previous verification result as stale and show the checking
    // state until the new token is verified.
    const status = !hasValidTokenShape
        ? "invalid"
        : (
            verification.token === token
                ? verification.status
                : "checking"
        )
    const checkError = verification.error

    const [formData, setFormData] = useState({
        password: "",
        confirmPassword: ""
    })
    const [showPassword, setShowPassword] = useState(false)
    const [showConfirmPassword, setShowConfirmPassword] = useState(false)
    const [fieldErrors, setFieldErrors] = useState({})
    const [error, setError] = useState("")
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        if (!hasValidTokenShape) {
            return undefined
        }

        let cancelled = false

        const checkToken = async () => {
            try {
                await api.get(
                    `/users/reset-password/${encodeURIComponent(token)}`
                )

                if (!cancelled) {
                    setVerification({
                        token,
                        status: "valid",
                        error: ""
                    })
                }
            }
            catch (requestError) {
                if (cancelled) return

                if (requestError.response?.status === 400) {
                    setVerification({
                        token,
                        status: "invalid",
                        error: ""
                    })
                }
                else {
                    setVerification({
                        token,
                        status: "error",
                        error: requestError.response?.data?.message
                            || "We could not verify this reset link right now. Please try again."
                    })
                }
            }
        }

        checkToken()

        return () => {
            cancelled = true
        }
    }, [token, hasValidTokenShape, checkAttempt])

    const retryVerification = () => {
        setVerification({
            token,
            status: "checking",
            error: ""
        })
        setCheckAttempt((current) => current + 1)
    }

    const handleChange = (event) => {
        const { name, value } = event.target
        const nextFormData = { ...formData, [name]: value }

        setFormData(nextFormData)
        setError("")
        setFieldErrors((currentErrors) => (
            getUpdatedPasswordResetFieldErrors(currentErrors, nextFormData)
        ))
    }

    const handleSubmit = async (event) => {
        event.preventDefault()

        if (loading || status !== "valid") return

        setError("")

        const validationErrors = getPasswordResetFieldErrors(formData)
        setFieldErrors(validationErrors)

        if (Object.keys(validationErrors).length) {
            return
        }

        setLoading(true)

        try {
            await api.post(
                `/users/reset-password/${encodeURIComponent(token)}`,
                { password: formData.password }
            )

            // The API has already revoked the refresh token and cleared the
            // auth cookies. Clear local auth state so login is reachable
            // immediately even if this browser had an old session.
            clearSession()

            navigate("/login", {
                replace: true,
                state: { message: PASSWORD_RESET_SUCCESS_MESSAGE }
            })
        }
        catch (requestError) {
            const responseData = requestError.response?.data
            const passwordError = responseData?.errors?.find(
                (item) => item.field === "password"
            )?.message

            if (passwordError) {
                setFieldErrors({ password: passwordError })
            }
            else if (
                requestError.response?.status === 400
                && responseData?.message === PASSWORD_RESET_TOKEN_INVALID_MESSAGE
            ) {
                setVerification({
                    token,
                    status: "invalid",
                    error: ""
                })
            }
            else {
                setError(
                    responseData?.message
                    || "We could not reset your password right now. Please try again."
                )
            }
        }
        finally {
            setLoading(false)
        }
    }

    const invalidMessage = token
        ? PASSWORD_RESET_TOKEN_INVALID_MESSAGE
        : "This password reset link is missing its token. Please request a new link."

    return (
        <AuthShell mode="reset">
            <header className="Auth-Header">
                <span className="Eyebrow">Password recovery</span>
                <h1>Reset Your Password</h1>
                <p>
                    Choose a new password for your CineScope account. The reset
                    link can only be used once.
                </p>
            </header>

            {
                status === "checking" && (
                    <div className="Auth-Notice" role="status" aria-live="polite">
                        <span className="Auth-Notice-Icon">
                            <LockIcon />
                        </span>
                        <h2>Checking your reset link</h2>
                        <p>This will only take a moment.</p>
                        <span className="Auth-Notice-Spinner" aria-hidden="true" />
                    </div>
                )
            }

            {
                status === "invalid" && (
                    <div className="Auth-Notice" role="alert">
                        <span className="Auth-Notice-Icon Auth-Notice-Icon--danger">
                            <InfoIcon />
                        </span>

                        <h2>Reset link unavailable</h2>
                        <p>{invalidMessage}</p>

                        <div className="Auth-Notice-Actions">
                            <Link
                                to="/forgot-password"
                                className="Button Button--primary"
                            >
                                Request a new link
                            </Link>

                            <Link to="/login" className="Button Button--ghost">
                                Back to sign in
                            </Link>
                        </div>
                    </div>
                )
            }

            {
                status === "error" && (
                    <div className="Auth-Notice" role="alert">
                        <span className="Auth-Notice-Icon Auth-Notice-Icon--danger">
                            <InfoIcon />
                        </span>

                        <h2>We could not verify this link</h2>
                        <p>{checkError}</p>

                        <div className="Auth-Notice-Actions">
                            <button
                                type="button"
                                className="Button Button--primary"
                                onClick={retryVerification}
                            >
                                Try again
                            </button>

                            <Link
                                to="/forgot-password"
                                className="Button Button--ghost"
                            >
                                Request a new link
                            </Link>
                        </div>
                    </div>
                )
            }

            {
                status === "valid" && (
                    <>
                        {
                            error && (
                                <p className="Auth-Error" role="alert">
                                    {error}
                                </p>
                            )
                        }

                        <form className="Auth-Form" onSubmit={handleSubmit} noValidate>
                            <label className="Auth-Field" htmlFor="reset-password">
                                <span>New password</span>

                                <div className={`Auth-Input Auth-Input--password${fieldErrors.password ? " Auth-Input--invalid" : ""}`}>
                                    <LockIcon className="Auth-Input-Icon" />

                                    <input
                                        id="reset-password"
                                        type={showPassword ? "text" : "password"}
                                        name="password"
                                        placeholder="Enter a new password"
                                        value={formData.password}
                                        onChange={handleChange}
                                        autoComplete="new-password"
                                        minLength={PASSWORD_MIN_LENGTH}
                                        aria-invalid={fieldErrors.password ? "true" : undefined}
                                        aria-describedby={fieldErrors.password ? "reset-password-error" : undefined}
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="Auth-Password-Toggle"
                                        onClick={() => setShowPassword((current) => !current)}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                        aria-pressed={showPassword}
                                    >
                                        {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                                    </button>
                                </div>

                                {
                                    fieldErrors.password && (
                                        <span
                                            className="Auth-Field-Error"
                                            id="reset-password-error"
                                            role="alert"
                                        >
                                            {fieldErrors.password}
                                        </span>
                                    )
                                }
                            </label>

                            <label className="Auth-Field" htmlFor="reset-confirm-password">
                                <span>Confirm new password</span>

                                <div className={`Auth-Input Auth-Input--password${fieldErrors.confirmPassword ? " Auth-Input--invalid" : ""}`}>
                                    <LockIcon className="Auth-Input-Icon" />

                                    <input
                                        id="reset-confirm-password"
                                        type={showConfirmPassword ? "text" : "password"}
                                        name="confirmPassword"
                                        placeholder="Re-enter your new password"
                                        value={formData.confirmPassword}
                                        onChange={handleChange}
                                        autoComplete="new-password"
                                        minLength={PASSWORD_MIN_LENGTH}
                                        aria-invalid={fieldErrors.confirmPassword ? "true" : undefined}
                                        aria-describedby={
                                            fieldErrors.confirmPassword
                                                ? "reset-confirm-password-error"
                                                : undefined
                                        }
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="Auth-Password-Toggle"
                                        onClick={() => setShowConfirmPassword((current) => !current)}
                                        aria-label={
                                            showConfirmPassword
                                                ? "Hide confirmed password"
                                                : "Show confirmed password"
                                        }
                                        aria-pressed={showConfirmPassword}
                                    >
                                        {showConfirmPassword ? <EyeOffIcon /> : <EyeIcon />}
                                    </button>
                                </div>

                                {
                                    fieldErrors.confirmPassword && (
                                        <span
                                            className="Auth-Field-Error"
                                            id="reset-confirm-password-error"
                                            role="alert"
                                        >
                                            {fieldErrors.confirmPassword}
                                        </span>
                                    )
                                }
                            </label>

                            <p className="Auth-Helper">
                                Use at least {PASSWORD_MIN_LENGTH} characters.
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
                                            Resetting password...
                                        </>
                                    ) : (
                                        "Reset Password"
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

export default ResetPassword
