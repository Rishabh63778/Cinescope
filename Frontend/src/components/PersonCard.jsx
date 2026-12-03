import { useState } from "react"
import { Link } from "react-router-dom"
import getInitials from "../utils/initials.js"
import "../styles/PersonCard.css"

function PersonCard({ person }) {
    const [imageFailed, setImageFailed] = useState(false)

    const profileUrl = person.profile?.url
    const showPhoto = Boolean(profileUrl) && !imageFailed
    const personPath = `/person/${person.id}`

    return (
        <article className="Person-Card">
            <Link
                to={personPath}
                className="Person-Card-Media"
                tabIndex={-1}
                aria-hidden="true"
            >
                {
                    showPhoto ? (
                        <img
                            className="Person-Card-Photo"
                            src={profileUrl}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            onError={() => setImageFailed(true)}
                        />
                    ) : (
                        <span className="Person-Card-Photo Person-Card-Fallback">
                            {getInitials(person.name)}
                        </span>
                    )
                }

                <span className="Person-Card-Scrim" aria-hidden="true" />
            </Link>

            <div className="Person-Card-Info">
                <span className="Person-Card-Department">
                    {person.knownForDepartment || "Film & TV"}
                </span>

                <h3>
                    <Link to={personPath}>{person.name}</Link>
                </h3>

                <p className="Person-Card-KnownFor">
                    {
                        person.knownForText
                            ? `Known for ${person.knownForText}`
                            : "Explore their filmography"
                    }
                </p>
            </div>
        </article>
    )
}

export default PersonCard
