import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useAuth } from "../context/useAuth.js"
import "../styles/SiteFooter.css"

const FooterLink = ({ to, children }) => (
    <Link to={to} className="Site-Footer-Link">
        {children}
    </Link>
)

function SiteFooter() {
    const { user, logout } = useAuth()
    const navigate = useNavigate()
    const [signingOut, setSigningOut] = useState(false)

    const handleSignOut = async () => {
        if (signingOut) return

        setSigningOut(true)

        try {
            await logout()
            navigate("/login")
        } finally {
            setSigningOut(false)
        }
    }

    return (
        <footer className="Site-Footer">
            <div className="Site-Footer-Inner">
                <div className="Site-Footer-Brand">
                    <Link to="/home" className="Site-Footer-Logo" aria-label="CineScope home">
                        <span className="Site-Footer-Mark" aria-hidden="true" />
                        CineScope<span>.</span>
                    </Link>

                    <p>
                        A considered way to discover films and series, follow the
                        people who make them and keep the ones you love close.
                    </p>
                </div>

                <nav className="Site-Footer-Nav" aria-label="Footer navigation">
                    <span className="Site-Footer-Heading">Explore</span>
                    <FooterLink to="/home">Home</FooterLink>
                    <FooterLink to="/movies">Movies</FooterLink>
                    <FooterLink to="/tv">TV shows</FooterLink>
                    <FooterLink to="/movies/top-rated">Top rated</FooterLink>
                    <FooterLink to="/genres">Genres</FooterLink>
                </nav>

                <nav className="Site-Footer-Nav" aria-label="Account navigation">
                    <span className="Site-Footer-Heading">Your library</span>
                    <FooterLink to="/search">Search</FooterLink>
                    <FooterLink to="/favourites">Favourites</FooterLink>
                    <FooterLink to="/profile">Profile</FooterLink>
                    {
                        user ? (
                            <button
                                type="button"
                                className="Site-Footer-Link Site-Footer-Link--Button"
                                onClick={handleSignOut}
                                disabled={signingOut}
                            >
                                {signingOut ? "Signing out…" : "Sign out"}
                            </button>
                        ) : (
                            <FooterLink to="/login">Sign in</FooterLink>
                        )
                    }
                </nav>

                <div className="Site-Footer-Attribution">
                    <span className="Site-Footer-Heading">Data</span>
                    <p>
                        Movie and TV data provided by{" "}
                        <a
                            href="https://www.themoviedb.org"
                            target="_blank"
                            rel="noreferrer"
                        >
                            TMDB
                        </a>
                        . This product uses the TMDB API but is not endorsed or
                        certified by TMDB.
                    </p>
                </div>
            </div>

            <div className="Site-Footer-Bottom">
                <span>© {new Date().getFullYear()} CineScope. Made for screen lovers.</span>
                <span className="Site-Footer-Tagline">Find your next frame.</span>
            </div>
        </footer>
    )
}

export default SiteFooter
