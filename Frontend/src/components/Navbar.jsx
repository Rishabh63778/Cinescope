import { useEffect, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { useAuth } from "../context/useAuth.js"
import { getDisplayName } from "../utils/user.js"
import ProfileDropdown from "./ProfileDropdown.jsx"
import ProfileAvatar from "./ProfileAvatar.jsx"
import SearchAutocomplete from "./SearchAutocomplete.jsx"
import {
    BookOpenIcon,
    CloseIcon,
    HeartIcon,
    LogoutIcon,
    MenuIcon,
    SearchIcon,
    SparkleIcon,
    UserIcon
} from "./Icons.jsx"
import "../styles/Navbar.css"

const isListRoute = (pathname, keys) => (
    keys.some((key) => pathname === `/movies/${key}`)
)

const BASE_NAV_ITEMS = [
    {
        label: "Home",
        to: "/home",
        isActive: (pathname) => pathname === "/home" || pathname === "/"
    },
    {
        label: "Movies",
        to: "/movies",
        isActive: (pathname) => (
            pathname === "/movies"
            || isListRoute(pathname, ["popular", "now-playing", "upcoming", "trending"])
        )
    },
    {
        label: "TV",
        to: "/tv",
        isActive: (pathname) => (
            pathname === "/tv" || pathname.startsWith("/tv/")
        )
    },
    {
        label: "Top Rated",
        to: "/movies/top-rated",
        isActive: (pathname) => pathname === "/movies/top-rated"
    },
    {
        label: "Genres",
        to: "/genres",
        isActive: (pathname) => (
            pathname === "/genres" || pathname.startsWith("/movies/genre/")
        )
    },
    {
        label: "Favourites",
        to: "/favourites",
        isActive: (pathname) => pathname === "/favourites"
    }
]

const DIARY_NAV_ITEM = {
    label: "Diary",
    to: "/diary",
    isActive: (pathname) => pathname === "/diary"
}

const RECOMMENDATIONS_NAV_ITEM = {
    label: "Recommendations",
    to: "/recommendations",
    isActive: (pathname) => pathname === "/recommendations"
}

const AUTHENTICATED_NAV_ITEMS = [DIARY_NAV_ITEM, RECOMMENDATIONS_NAV_ITEM]

function MobileNavigation() {
    const { user, loading, logout } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()

    const [menuOpen, setMenuOpen] = useState(false)
    const [loggingOut, setLoggingOut] = useState(false)

    const panelRef = useRef(null)
    const menuButtonRef = useRef(null)

    const displayName = user ? getDisplayName(user) : ""
    const email = user?.email || ""
    const navItems = user
        ? [...BASE_NAV_ITEMS, ...AUTHENTICATED_NAV_ITEMS]
        : BASE_NAV_ITEMS

    useEffect(() => {
        if (!menuOpen) return undefined

        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = "hidden"

        const focusables = () => (
            panelRef.current
                ? Array.from(
                    panelRef.current.querySelectorAll(
                        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
                    )
                )
                : []
        )

        const timer = window.setTimeout(() => {
            focusables()[0]?.focus()
        }, 30)

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                setMenuOpen(false)
                menuButtonRef.current?.focus()
                return
            }

            if (event.key !== "Tab") return

            const items = focusables()

            if (items.length === 0) return

            const first = items[0]
            const last = items[items.length - 1]

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault()
                last.focus()
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault()
                first.focus()
            }
        }

        document.addEventListener("keydown", handleKeyDown)

        return () => {
            window.clearTimeout(timer)
            document.removeEventListener("keydown", handleKeyDown)
            document.body.style.overflow = previousOverflow
        }
    }, [menuOpen])

    const closeMenu = () => {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
    }

    const handleMobileLogout = async () => {
        if (loggingOut) return

        setLoggingOut(true)

        try {
            await logout()
        } catch {
            // Local auth state is cleared by the context even if the request fails.
        } finally {
            setLoggingOut(false)
            closeMenu()
            navigate("/login", { replace: true })
        }
    }

    return (
        <>
            <button
                ref={menuButtonRef}
                type="button"
                className="Navbar-Icon-Button Navbar-Menu-Button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={menuOpen}
                aria-controls="mobile-navigation"
            >
                <MenuIcon />
            </button>

            {
                menuOpen && (
                    <div className="Nav-Mobile">
                        <button
                            type="button"
                            className="Nav-Mobile-Backdrop"
                            onClick={closeMenu}
                            aria-label="Close navigation menu"
                            tabIndex={-1}
                        />

                        <div
                            id="mobile-navigation"
                            ref={panelRef}
                            className="Nav-Mobile-Panel"
                            role="dialog"
                            aria-modal="true"
                            aria-label="Site navigation"
                        >
                            <div className="Nav-Mobile-Header">
                                <Link
                                    to="/home"
                                    className="Brand"
                                    onClick={closeMenu}
                                    aria-label="CineScope home"
                                >
                                    <span className="Brand-Mark" aria-hidden="true" />
                                    <span className="Brand-Text">
                                        CineScope<span className="Brand-Dot">.</span>
                                    </span>
                                </Link>

                                <button
                                    type="button"
                                    className="Navbar-Icon-Button"
                                    onClick={closeMenu}
                                    aria-label="Close navigation menu"
                                >
                                    <CloseIcon />
                                </button>
                            </div>

                            <nav className="Nav-Mobile-Links" aria-label="Mobile navigation">
                                {
                                    navItems.map((item) => {
                                        const active = item.isActive(location.pathname)

                                        return (
                                            <Link
                                                key={item.to}
                                                to={item.to}
                                                onClick={closeMenu}
                                                className={`Nav-Mobile-Link${active ? " is-active" : ""}`}
                                                aria-current={active ? "page" : undefined}
                                            >
                                                {item.label}
                                            </Link>
                                        )
                                    })
                                }

                                <Link
                                    to="/search"
                                    onClick={closeMenu}
                                    className={`Nav-Mobile-Link${location.pathname === "/search" ? " is-active" : ""}`}
                                    aria-current={location.pathname === "/search" ? "page" : undefined}
                                >
                                    Search
                                </Link>
                            </nav>

                            <div className="Nav-Mobile-Auth">
                                {
                                    loading ? (
                                        <div className="Nav-Mobile-Auth-Skeleton" aria-label="Loading profile">
                                            <span className="Skeleton-Block" />
                                        </div>
                                    ) : user ? (
                                        <>
                                            <div className="Nav-Mobile-User">
                                                <ProfileAvatar user={user} size="menu" />

                                                <div className="Nav-Mobile-User-Text">
                                                    <strong title={displayName}>{displayName}</strong>
                                                    <span title={email}>{email}</span>
                                                </div>
                                            </div>

                                            <Link
                                                to="/profile"
                                                className="Nav-Mobile-Action"
                                                onClick={closeMenu}
                                            >
                                                <UserIcon />
                                                View profile
                                            </Link>

                                            <Link
                                                to="/recommendations"
                                                className="Nav-Mobile-Action"
                                                onClick={closeMenu}
                                            >
                                                <SparkleIcon />
                                                Recommendations
                                            </Link>

                                            <Link
                                                to="/favourites"
                                                className="Nav-Mobile-Action"
                                                onClick={closeMenu}
                                            >
                                                <HeartIcon />
                                                My favourites
                                            </Link>

                                            <Link
                                                to="/diary"
                                                className="Nav-Mobile-Action"
                                                onClick={closeMenu}
                                            >
                                                <BookOpenIcon />
                                                My diary &amp; stats
                                            </Link>

                                            <button
                                                type="button"
                                                className="Nav-Mobile-Action Nav-Mobile-Action--danger"
                                                onClick={handleMobileLogout}
                                                disabled={loggingOut}
                                            >
                                                <LogoutIcon />
                                                {loggingOut ? "Signing out…" : "Sign out"}
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <Link
                                                to="/login"
                                                className="Button Button--primary Nav-Mobile-Auth-Button"
                                                onClick={closeMenu}
                                            >
                                                Sign in
                                            </Link>

                                            <Link
                                                to="/register"
                                                className="Button Button--ghost Nav-Mobile-Auth-Button"
                                                onClick={closeMenu}
                                            >
                                                Create account
                                            </Link>
                                        </>
                                    )
                                }
                            </div>

                            <p className="Nav-Mobile-Footer">
                                Movie and TV data powered by TMDB.
                            </p>
                        </div>
                    </div>
                )
            }
        </>
    )
}

function Navbar() {
    const { user, loading } = useAuth()
    const location = useLocation()

    const [scrolled, setScrolled] = useState(false)
    const navItems = user
        ? [...BASE_NAV_ITEMS, ...AUTHENTICATED_NAV_ITEMS]
        : BASE_NAV_ITEMS

    const searchQuery = location.pathname === "/search"
        ? new URLSearchParams(location.search).get("q") || ""
        : ""

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 8)

        onScroll()
        window.addEventListener("scroll", onScroll, { passive: true })

        return () => window.removeEventListener("scroll", onScroll)
    }, [])

    return (
        <>
            <a className="Skip-Link" href="#main-content">
                Skip to content
            </a>

            <header className={`Navbar${scrolled ? " is-scrolled" : ""}`}>
                <div className="Navbar-Inner">
                    <Link to="/home" className="Brand" aria-label="CineScope home">
                        <span className="Brand-Mark" aria-hidden="true" />
                        <span className="Brand-Text">
                            CineScope<span className="Brand-Dot">.</span>
                        </span>
                    </Link>

                    <nav className="Navbar-Links" aria-label="Main navigation">
                        {
                            navItems.map((item) => {
                                const active = item.isActive(location.pathname)

                                return (
                                    <Link
                                        key={item.to}
                                        to={item.to}
                                        className={`Navbar-Link${active ? " is-active" : ""}`}
                                        aria-current={active ? "page" : undefined}
                                    >
                                        {item.label}
                                    </Link>
                                )
                            })
                        }
                    </nav>

                    <div className="Navbar-Actions">
                        <SearchAutocomplete
                            key={`search:${location.pathname}${location.search}`}
                            initialValue={searchQuery}
                        />

                        <Link
                            to="/search"
                            className="Navbar-Icon-Button Navbar-Search-Mobile"
                            aria-label="Search"
                        >
                            <SearchIcon />
                        </Link>

                        <div className="Navbar-Profile">
                            {
                                loading ? (
                                    <span
                                        className="Profile-Trigger-Skeleton"
                                        aria-label="Loading profile"
                                    />
                                ) : user ? (
                                    <ProfileDropdown />
                                ) : (
                                    <Link to="/login" className="Navbar-SignIn">
                                        Sign in
                                    </Link>
                                )
                            }
                        </div>

                        <MobileNavigation key={`mobile:${location.pathname}`} />
                    </div>
                </div>
            </header>
        </>
    )
}

export default Navbar
