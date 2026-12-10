import { Link } from "react-router-dom"
import Navbar from "../components/Navbar.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import { FilmIcon } from "../components/Icons.jsx"
import "../styles/MovieListing.css"

function NotFound() {
    return (
        <div className="MovieListing">
            <Navbar />

            <main id="main-content" className="Listing-Main">
                <div className="State-Card Listing-State">
                    <span className="State-Icon">
                        <FilmIcon />
                    </span>

                    <span className="Eyebrow">404 — Scene not found</span>

                    <h1>This page has left the theatre.</h1>

                    <p>
                        The page you requested does not exist or may have moved.
                        Check the address or head back to somewhere worth watching.
                    </p>

                    <Link to="/home" className="Button Button--primary">
                        Back to home
                    </Link>

                    <Link to="/movies" className="Button Button--ghost">
                        Browse movies
                    </Link>
                </div>
            </main>

            <SiteFooter />
        </div>
    )
}

export default NotFound
