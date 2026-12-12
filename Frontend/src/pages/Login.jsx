import { useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import AuthShell from "../components/AuthShell.jsx"
import {
    EyeIcon,
    EyeOffIcon,
    LockIcon,
    UserIcon
} from "../components/Icons.jsx"
import { useAuth } from "../context/useAuth.js"

function Login() {
    const [formData, setFormData] = useState({
        identifier: "",
        password: ""
    })

    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")

    const { login } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()

    const successMessage = location.state?.message

    const handleChange = (e) => {
        setFormData({
            ...formData, [e.target.name]: e.target.value
        })
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError("")

        const identifier = formData.identifier.trim()

        if (!identifier || !formData.password) {
            setError("Enter your username or email and password.")
            return
        }

        try {
            setLoading(true)

            const credentials = identifier.includes("@")
                ? { email: identifier, password: formData.password }
                : { username: identifier, password: formData.password }

            await login(credentials)
            navigate(location.state?.from || "/home", { replace: true })
        }
        catch (error) {
            setError(error.response?.data?.message || "Login failed. Please try again.")
        }
        finally {
            setLoading(false)
        }
    }

    return (
        <AuthShell mode="login">
            <header className="Auth-Header">
                <span className="Eyebrow">Welcome back</span>
                <h1>Sign in to your account</h1>
                <p>Enter your details below to continue your movie journey.</p>
            </header>

            {
                successMessage && (
                    <p className="Auth-Success" role="status">
                        {successMessage}
                    </p>
                )
            }

            {
                error && (
                    <p className="Auth-Error" role="alert">
                        {error}
                    </p>
                )
            }

            <form className="Auth-Form" onSubmit={handleSubmit}>
                <label className="Auth-Field">
                    <span>Username or email</span>

                    <div className="Auth-Input">
                        <UserIcon className="Auth-Input-Icon" />

                        <input
                            type="text"
                            name="identifier"
                            placeholder="Enter your username or email"
                            value={formData.identifier}
                            onChange={handleChange}
                            autoComplete="username"
                            required
                        />
                    </div>
                </label>

                <label className="Auth-Field">
                    <span>Password</span>

                    <div className="Auth-Input Auth-Input--password">
                        <LockIcon className="Auth-Input-Icon" />

                        <input
                            type={showPassword ? "text" : "password"}
                            name="password"
                            placeholder="Enter your password"
                            value={formData.password}
                            onChange={handleChange}
                            autoComplete="current-password"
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
                </label>

                <p className="Auth-Forgot">
                    <Link to="/forgot-password">Forgot Password?</Link>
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
                                Signing in...
                            </>
                        ) : (
                            "Sign in"
                        )
                    }
                </button>
            </form>

            <p className="Auth-Redirect">
                New to CineScope? <Link to="/register">Create an account</Link>
            </p>

            <p className="Auth-Secure">
                <LockIcon />
                Secure, encrypted sign-in
            </p>
        </AuthShell>
    )
}

export default Login
