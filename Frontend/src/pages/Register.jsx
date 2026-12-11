import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import api from "../api/axios.js"
import AuthShell from "../components/AuthShell.jsx"
import {
    EyeIcon,
    EyeOffIcon,
    LockIcon,
    MailIcon,
    UserIcon
} from "../components/Icons.jsx"
import {
    PASSWORD_MIN_LENGTH,
    getRegistrationFieldErrors,
    getUpdatedFieldErrors,
    normalizeEmail
} from "../utils/validation.js"

const REGISTER_FIELDS = [
    "fullName",
    "username",
    "email",
    "password",
    "confirmPassword"
]

function Register() {
    const [formData, setFormData] = useState({
        fullName: "",
        username: "",
        email: "",
        password: "",
        confirmPassword: ""
    })

    const navigate = useNavigate()

    const [showPassword, setShowPassword] = useState(false)
    const [showConfirmPassword, setShowConfirmPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const [fieldErrors, setFieldErrors] = useState({})

    const handleChange = (e) => {
        const { name, value } = e.target
        const nextFormData = { ...formData, [name]: value }

        setFormData(nextFormData)
        setError("")

        setFieldErrors((currentErrors) => (
            getUpdatedFieldErrors(currentErrors, nextFormData)
        ))
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError("")

        const email = normalizeEmail(formData.email)
        const validationErrors = getRegistrationFieldErrors(formData)

        setFieldErrors(validationErrors)

        if (Object.keys(validationErrors).length) {
            return
        }

        const fullName = formData.fullName.trim()
        const username = formData.username.trim()

        try {
            setLoading(true)

            await api.post("/users/register", {
                fullName,
                username,
                email,
                password: formData.password
            })

            navigate("/login", {
                replace: true,
                state: { message: "Account created successfully. Please sign in." }
            })
        }
        catch (error) {
            const responseData = error.response?.data
            const nextFieldErrors = {}

            if (Array.isArray(responseData?.errors)) {
                responseData.errors.forEach(({ field, message }) => {
                    if (REGISTER_FIELDS.includes(field) && message) {
                        nextFieldErrors[field] = message
                    }
                })
            }

            if (Object.keys(nextFieldErrors).length) {
                setFieldErrors(nextFieldErrors)
            }
            else {
                setError(responseData?.message || "Registration failed. Please try again.")
            }
        }
        finally {
            setLoading(false)
        }
    }

    return (
        <AuthShell mode="register">
            <header className="Auth-Header">
                <span className="Eyebrow">New here?</span>
                <h1>Create your account</h1>
                <p>Join CineScope and start building a library of the films you love.</p>
            </header>

            {
                error && (
                    <p className="Auth-Error" role="alert">
                        {error}
                    </p>
                )
            }

            <form className="Auth-Form" onSubmit={handleSubmit} noValidate>
                <label className="Auth-Field" htmlFor="register-full-name">
                    <span>Full name</span>

                    <div className={`Auth-Input${fieldErrors.fullName ? " Auth-Input--invalid" : ""}`}>
                        <UserIcon className="Auth-Input-Icon" />

                        <input
                            id="register-full-name"
                            type="text"
                            name="fullName"
                            placeholder="Enter your real full name"
                            value={formData.fullName}
                            onChange={handleChange}
                            autoComplete="name"
                            aria-invalid={fieldErrors.fullName ? "true" : undefined}
                            aria-describedby={fieldErrors.fullName ? "register-full-name-error" : undefined}
                            required
                        />
                    </div>

                    {
                        fieldErrors.fullName && (
                            <span
                                className="Auth-Field-Error"
                                id="register-full-name-error"
                                role="alert"
                            >
                                {fieldErrors.fullName}
                            </span>
                        )
                    }
                </label>

                <label className="Auth-Field" htmlFor="register-username">
                    <span>Username</span>

                    <div className={`Auth-Input${fieldErrors.username ? " Auth-Input--invalid" : ""}`}>
                        <UserIcon className="Auth-Input-Icon" />

                        <input
                            id="register-username"
                            type="text"
                            name="username"
                            placeholder="Choose a username"
                            value={formData.username}
                            onChange={handleChange}
                            autoComplete="username"
                            autoCapitalize="none"
                            spellCheck="false"
                            aria-invalid={fieldErrors.username ? "true" : undefined}
                            aria-describedby={fieldErrors.username ? "register-username-error" : undefined}
                            required
                        />
                    </div>

                    {
                        fieldErrors.username && (
                            <span
                                className="Auth-Field-Error"
                                id="register-username-error"
                                role="alert"
                            >
                                {fieldErrors.username}
                            </span>
                        )
                    }
                </label>

                <label className="Auth-Field" htmlFor="register-email">
                    <span>Email address</span>

                    <div className={`Auth-Input${fieldErrors.email ? " Auth-Input--invalid" : ""}`}>
                        <MailIcon className="Auth-Input-Icon" />

                        <input
                            id="register-email"
                            type="email"
                            name="email"
                            placeholder="you@example.com"
                            value={formData.email}
                            onChange={handleChange}
                            autoComplete="email"
                            inputMode="email"
                            autoCapitalize="none"
                            spellCheck="false"
                            aria-invalid={fieldErrors.email ? "true" : undefined}
                            aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
                            required
                        />
                    </div>

                    {
                        fieldErrors.email && (
                            <span
                                className="Auth-Field-Error"
                                id="register-email-error"
                                role="alert"
                            >
                                {fieldErrors.email}
                            </span>
                        )
                    }
                </label>

                <label className="Auth-Field" htmlFor="register-password">
                    <span>Password</span>

                    <div className={`Auth-Input Auth-Input--password${fieldErrors.password ? " Auth-Input--invalid" : ""}`}>
                        <LockIcon className="Auth-Input-Icon" />

                        <input
                            id="register-password"
                            type={showPassword ? "text" : "password"}
                            name="password"
                            placeholder="Create a password"
                            value={formData.password}
                            onChange={handleChange}
                            autoComplete="new-password"
                            minLength={PASSWORD_MIN_LENGTH}
                            aria-invalid={fieldErrors.password ? "true" : undefined}
                            aria-describedby={fieldErrors.password ? "register-password-error" : undefined}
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
                                id="register-password-error"
                                role="alert"
                            >
                                {fieldErrors.password}
                            </span>
                        )
                    }
                </label>

                <label className="Auth-Field" htmlFor="register-confirm-password">
                    <span>Confirm password</span>

                    <div className={`Auth-Input Auth-Input--password${fieldErrors.confirmPassword ? " Auth-Input--invalid" : ""}`}>
                        <LockIcon className="Auth-Input-Icon" />

                        <input
                            id="register-confirm-password"
                            type={showConfirmPassword ? "text" : "password"}
                            name="confirmPassword"
                            placeholder="Re-enter your password"
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            autoComplete="new-password"
                            minLength={PASSWORD_MIN_LENGTH}
                            aria-invalid={fieldErrors.confirmPassword ? "true" : undefined}
                            aria-describedby={
                                fieldErrors.confirmPassword
                                    ? "register-confirm-password-error"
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
                                id="register-confirm-password-error"
                                role="alert"
                            >
                                {fieldErrors.confirmPassword}
                            </span>
                        )
                    }
                </label>

                <button
                    type="submit"
                    className="Button Button--primary Auth-Submit"
                    disabled={loading}
                >
                    {
                        loading ? (
                            <>
                                <span className="Auth-Spinner" aria-hidden="true" />
                                Creating account...
                            </>
                        ) : (
                            "Create account"
                        )
                    }
                </button>
            </form>

            <p className="Auth-Redirect">
                Already have an account? <Link to="/login">Sign in</Link>
            </p>

            <p className="Auth-Secure">
                <LockIcon />
                Your details stay private
            </p>
        </AuthShell>
    )
}

export default Register
