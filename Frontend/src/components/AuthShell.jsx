import { Link } from "react-router-dom"
import { CheckIcon } from "./Icons.jsx"
import "../styles/Auth.css"

const COPY = {
    login: {
        eyebrow: "Your cinema, curated",
        title: "Every great movie night starts here.",
        text: "Sign in to pick up right where you left off. Your favourites and the films you have saved are waiting.",
        features: [
            "Keep every film you love in one place",
            "A calmer, more considered way to browse",
            "Cast, genres and hidden gems at a glance"
        ]
    },
    register: {
        eyebrow: "Join CineScope",
        title: "Build a cinema that feels like yours.",
        text: "Create an account to save the films you love, revisit them any time and discover what to watch next.",
        features: [
            "Save favourites to your personal library",
            "Pick up where you left off, on any device",
            "Free to join, built for film lovers"
        ]
    },
    forgot: {
        eyebrow: "Password recovery",
        title: "A good story is never locked away.",
        text: "Enter the email address linked to your CineScope account and we will send you a secure link to choose a new password.",
        features: [
            "Reset links expire after 15 minutes",
            "Your favourites and watch history stay intact",
            "The link is sent only to your registered inbox"
        ]
    },
    reset: {
        eyebrow: "Password recovery",
        title: "Turn the page on an old password.",
        text: "Choose a strong new password to get back to your CineScope library. The reset link can only be used once.",
        features: [
            "Use at least 8 characters",
            "Your details are never shared",
            "Sign in again with your new password"
        ]
    }
}

function AuthShell({ mode = "login", children }) {
    const copy = COPY[mode] || COPY.login
    const modifier = COPY[mode] ? mode : "login"

    return (
        <div className={`Auth Auth--${modifier}`}>
            <aside className="Auth-Showcase">
                <Link to="/" className="Auth-Brand" aria-label="CineScope home">
                    CineScope<span>.</span>
                </Link>

                <div className="Auth-Showcase-Content">
                    <span className="Eyebrow">{copy.eyebrow}</span>

                    <h1>{copy.title}</h1>

                    <p className="Auth-Showcase-Text">{copy.text}</p>

                    <ul className="Auth-Features">
                        {
                            copy.features.map((feature) => (
                                <li key={feature}>
                                    <span className="Auth-Feature-Marker" aria-hidden="true">
                                        <CheckIcon />
                                    </span>
                                    {feature}
                                </li>
                            ))
                        }
                    </ul>
                </div>

                <p className="Auth-Showcase-Footer">
                    © {new Date().getFullYear()} CineScope — Find your next frame.
                </p>
            </aside>

            <main className="Auth-Panel">
                <div className="Auth-Box">
                    <Link
                        to="/"
                        className="Auth-Brand Auth-Brand--mobile"
                        aria-label="CineScope home"
                    >
                        CineScope<span>.</span>
                    </Link>

                    {children}
                </div>
            </main>
        </div>
    )
}

export default AuthShell
