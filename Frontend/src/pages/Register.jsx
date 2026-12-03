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

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value })
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError("")

        const fullName = formData.fullName.trim()
        const username = formData.username.trim()
        const email = formData.email.trim()

        if (!fullName) {
            return setError("Please enter your full name.")
        }

        if (!username) {
            return setError("Please choose a username.")
        }

        if (!email) {
            return setError("Please enter your email address.")
        }

        if (formData.password !== formData.confirmPassword) {
            return setError("Passwords do not match.")
        }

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
            setError(error.response?.data?.message || "Registration failed. Please try again.")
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

            <form className="Auth-Form" onSubmit={handleSubmit}>
                <label className="Auth-Field">
                    <span>Full name</span>

                    <div className="Auth-Input">
                        <UserIcon className="Auth-Input-Icon" />

                        <input
                            type="text"
                            name="fullName"
                            placeholder="Enter your real full name"
                            value={formData.fullName}
                            onChange={handleChange}
                            autoComplete="name"
                            required
                        />
                    </div>
                </label>

                <label className="Auth-Field">
                    <span>Username</span>

                    <div className="Auth-Input">
                        <UserIcon className="Auth-Input-Icon" />

                        <input
                            type="text"
                            name="username"
                            placeholder="Choose a username"
                            value={formData.username}
                            onChange={handleChange}
                            autoComplete="username"
                            required
                        />
                    </div>
                </label>

                <label className="Auth-Field">
                    <span>Email address</span>

                    <div className="Auth-Input">
                        <MailIcon className="Auth-Input-Icon" />

                        <input
                            type="email"
                            name="email"
                            placeholder="you@example.com"
                            value={formData.email}
                            onChange={handleChange}
                            autoComplete="email"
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
                            placeholder="Create a password"
                            value={formData.password}
                            onChange={handleChange}
                            autoComplete="new-password"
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

                <label className="Auth-Field">
                    <span>Confirm password</span>

                    <div className="Auth-Input Auth-Input--password">
                        <LockIcon className="Auth-Input-Icon" />

                        <input
                            type={showConfirmPassword ? "text" : "password"}
                            name="confirmPassword"
                            placeholder="Re-enter your password"
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            autoComplete="new-password"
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
