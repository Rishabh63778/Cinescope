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
    }
}

function AuthShell({ mode = "login", children }) {
    const isRegister = mode === "register"
    const copy = isRegister ? COPY.register : COPY.login

    return (
        <div className={`Auth ${isRegister ? "Auth--register" : "Auth--login"}`}>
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
