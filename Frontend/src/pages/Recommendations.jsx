import { useCallback, useState } from "react"
import { Link } from "react-router-dom"
import Navbar from "../components/Navbar.jsx"
import RecommendationSection from "../components/RecommendationSection.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import {
    ArrowLeftIcon,
    InfoIcon,
    RewatchIcon
} from "../components/Icons.jsx"
import {
    RECOMMENDATION_SECTIONS,
    getRecommendationsIntro
} from "../utils/recommendations.js"
import "../styles/Recommendations.css"

function Recommendations() {
    const [refreshToken, setRefreshToken] = useState(0)
    const [activityState, setActivityState] = useState(null)

    const handleActivity = useCallback((sectionId, activity) => {
        if (!activity) return

        setActivityState((current) => {
            if (sectionId === "recommended") {
                return { sectionId, activity }
            }

            if (current?.sectionId === "recommended") return current

            return { sectionId, activity }
        })
    }, [])

    const handleRefresh = () => {
        setActivityState(null)
        setRefreshToken((current) => current + 1)
    }

    const intro = getRecommendationsIntro(activityState?.activity)

    return (
        <div className="Recommendations-Page">
            <Navbar />

            <main id="main-content" className="Recommendations-Main">
                <header className="Recommendations-Header">
                    <Link to="/home" className="Recommendations-Back">
                        <ArrowLeftIcon />
                        Back to home
                    </Link>

                    <div className="Recommendations-Header-Row">
                        <div className="Recommendations-Header-Copy">
                            <span className="Eyebrow">Personalized for you</span>
                            <h1>Recommended for You</h1>
                            <p className="Recommendations-Intro">{intro}</p>
                        </div>

                        <div className="Recommendations-Header-Actions">
                            <button
                                type="button"
                                className="Button Button--secondary Button--sm Recommendations-Refresh"
                                onClick={handleRefresh}
                            >
                                <RewatchIcon />
                                Refresh picks
                            </button>
                        </div>
                    </div>

                    <p className="Recommendations-Disclosure">
                        <InfoIcon />
                        <span>
                            Picks combine TMDB titles with your CineScope diary,
                            favourites and watch history, using transparent weighted
                            signals — not an ML model.
                        </span>
                    </p>
                </header>

                <div className="Recommendations-Sections">
                    {
                        RECOMMENDATION_SECTIONS.map((section) => (
                            <RecommendationSection
                                key={section.id}
                                section={section}
                                refreshToken={refreshToken}
                                onActivity={handleActivity}
                            />
                        ))
                    }
                </div>
            </main>

            <SiteFooter />
        </div>
    )
}

export default Recommendations
