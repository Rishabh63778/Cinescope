import { useCallback, useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import api from "../api/axios.js"
import { fetchDiaryStats } from "../api/diary.js"
import DiaryPoster from "../components/DiaryPoster.jsx"
import ImageCropper from "../components/ImageCropper.jsx"
import Navbar from "../components/Navbar.jsx"
import ProfileAvatar from "../components/ProfileAvatar.jsx"
import SiteFooter from "../components/SiteFooter.jsx"
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    BookOpenIcon,
    CalendarIcon,
    CameraIcon,
    FilmIcon,
    HeartIcon,
    MailIcon,
    RewatchIcon,
    SearchIcon,
    TvIcon,
    UserIcon
} from "../components/Icons.jsx"
import { useAuth } from "../context/useAuth.js"
import { getWatchBadgeLabel } from "../utils/diaryEntries.js"
import { formatWatchedDateLocal, toWatchedDateInput } from "../utils/diaryDates.js"
import { getAvatarUrl, getDisplayName } from "../utils/user.js"
import "../styles/Profile.css"

const MAX_AVATAR_SIZE = 5 * 1024 * 1024
const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"]

const formatdate = (value) => {
    if (!value) return "Not available"

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) return "Not available"

    return new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric"
    }).format(date)
}

function Profile() {
    const { user, refreshUser, updateUser } = useAuth()
    const fileInputRef = useRef(null)
    const cropUrlRef = useRef("")

    const [uploading, setUploading] = useState(false)
    const [uploadError, setUploadError] = useState("")
    const [uploadSuccess, setUploadSuccess] = useState("")
    const [cropSource, setCropSource] = useState(null)

    const [diaryResult, setDiaryResult] = useState({ key: null, stats: null, error: "" })
    const [diaryReloadToken, setDiaryReloadToken] = useState(0)

    const userId = user?._id || null
    const diaryRequestKey = userId ? `${userId}:${diaryReloadToken}` : null
    const diaryIsCurrent = diaryRequestKey !== null && diaryResult.key === diaryRequestKey
    const diaryLoading = Boolean(userId) && !diaryIsCurrent
    const diaryStats = diaryIsCurrent ? diaryResult.stats : null
    const diaryError = diaryIsCurrent ? diaryResult.error : ""

    useEffect(() => {
        refreshUser()
    }, [refreshUser])

    useEffect(() => {
        if (!diaryRequestKey) return undefined

        let cancelled = false
        const controller = new AbortController()

        fetchDiaryStats({ signal: controller.signal })
            .then((response) => {
                if (cancelled) return

                const data = response.data?.data

                setDiaryResult({
                    key: diaryRequestKey,
                    stats: data && typeof data === "object" ? data : null,
                    error: ""
                })
            })
            .catch((error) => {
                if (cancelled) return

                if (
                    error?.code === "ERR_CANCELED"
                    || error?.name === "CanceledError"
                ) {
                    return
                }

                setDiaryResult({
                    key: diaryRequestKey,
                    stats: null,
                    error: error.response?.data?.message
                        || "Unable to load your diary summary."
                })
            })

        return () => {
            cancelled = true
            controller.abort()
        }
    }, [diaryRequestKey])

    useEffect(() => () => {
        if (cropUrlRef.current) {
            URL.revokeObjectURL(cropUrlRef.current)
            cropUrlRef.current = ""
        }
    }, [])

    const closeCropper = useCallback(() => {
        if (cropUrlRef.current) {
            URL.revokeObjectURL(cropUrlRef.current)
            cropUrlRef.current = ""
        }

        setCropSource(null)
    }, [])

    if (!user) return null

    const displayName = getDisplayName(user)
    const email = user.email || "Not available"
    const username = user.username || "Not available"
    const memberSince = formatdate(user.createdAt)
    const diaryTotalEntries = Number(diaryStats?.totalEntries) || 0
    const diaryRecent = Array.isArray(diaryStats?.recentEntries)
        ? diaryStats.recentEntries.slice(0, 5)
        : []

    const handleAvatarChange = (event) => {
        const file = event.target.files?.[0]

        event.target.value = ""

        if (!file || uploading) return

        setUploadError("")
        setUploadSuccess("")

        if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
            setUploadError("Choose a JPEG, PNG or WebP image.")
            return
        }

        if (file.size > MAX_AVATAR_SIZE) {
            setUploadError("The image must be 5 MB or smaller.")
            return
        }

        if (cropUrlRef.current) {
            URL.revokeObjectURL(cropUrlRef.current)
        }

        const url = URL.createObjectURL(file)

        cropUrlRef.current = url
        setCropSource({ url, fileName: file.name })
    }

    const handleCropConfirm = async (croppedFile) => {
        setUploadError("")
        setUploadSuccess("")
        setUploading(true)

        try {
            const formData = new FormData()
            formData.append("avatar", croppedFile)

            const response = await api.patch("/users/avatar", formData)
            const updatedUser = response?.data?.data

            if (updatedUser) {
                updateUser(updatedUser)
            } else {
                await refreshUser()
            }

            setUploadSuccess("Profile picture updated.")
            closeCropper()
        } catch (error) {
            setUploadError(
                error.response?.data?.message
                || "Could not upload the picture. Please try again."
            )
        } finally {
            setUploading(false)
        }
    }

    const handleCropCancel = () => {
        if (uploading) return

        setUploadError("")
        closeCropper()
    }

    return (
        <div className="Profile-Page">
            <Navbar />

            <main id="main-content" className="Profile-Main">
                <Link to="/home" className="Profile-Back">
                    <ArrowLeftIcon />
                    Back to home
                </Link>

                <section className="Profile-Card">
                    <div className="Profile-Card-Hero">
                        <div className="Profile-Avatar-Editor">
                            <span className="Profile-Avatar-Halo" aria-hidden="true" />

                            <ProfileAvatar user={user} size="large" />

                            <div className="Profile-Avatar-Actions">
                                <button
                                    type="button"
                                    className="Profile-Avatar-Button"
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={uploading}
                                >
                                    <CameraIcon className="Profile-Avatar-Button-Icon" />
                                    {uploading
                                        ? "Uploading..."
                                        : getAvatarUrl(user)
                                            ? "Change photo"
                                            : "Upload photo"}
                                </button>

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    className="Profile-Avatar-Input"
                                    onChange={handleAvatarChange}
                                />

                                <span className="Profile-Avatar-Hint">
                                    JPEG, PNG or WebP · max 5 MB · crop before saving
                                </span>

                                {uploadError && (
                                    <p
                                        className="Profile-Avatar-Message Profile-Avatar-Message--error"
                                        role="alert"
                                    >
                                        {uploadError}
                                    </p>
                                )}

                                {uploadSuccess && (
                                    <p
                                        className="Profile-Avatar-Message Profile-Avatar-Message--success"
                                        role="status"
                                    >
                                        {uploadSuccess}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="Profile-Identity">
                            <span className="Eyebrow">CineScope member</span>
                            <h1>{displayName}</h1>
                            <p className="Profile-Email">{email}</p>

                            <div className="Profile-Hero-Actions">
                                <Link to="/favourites" className="Button Button--primary">
                                    <HeartIcon />
                                    My favourites
                                </Link>
                                <Link
                                    to="/diary"
                                    className="Button Button--ghost Profile-Diary-HeroLink"
                                >
                                    <BookOpenIcon />
                                    My diary &amp; stats
                                </Link>
                                <Link to="/search" className="Button Button--ghost">
                                    <SearchIcon />
                                    Find something to watch
                                </Link>
                            </div>
                        </div>
                    </div>

                    <div className="Profile-Details">
                        <div className="Profile-Details-Header">
                            <div>
                                <span className="Eyebrow">Your account</span>
                                <h2>Account details</h2>
                            </div>

                            <Link to="/home" className="Profile-Browse-Link">
                                Browse titles
                                <ArrowRightIcon />
                            </Link>
                        </div>

                        <div className="Profile-Details-Grid">
                            <div className="Profile-Detail">
                                <span className="Profile-Detail-Icon">
                                    <UserIcon />
                                </span>

                                <div>
                                    <span className="Profile-Detail-Label">Username</span>
                                    <span className="Profile-Detail-Value">{username}</span>
                                </div>
                            </div>

                            <div className="Profile-Detail">
                                <span className="Profile-Detail-Icon">
                                    <MailIcon />
                                </span>

                                <div>
                                    <span className="Profile-Detail-Label">Email address</span>
                                    <span className="Profile-Detail-Value">{email}</span>
                                </div>
                            </div>

                            <div className="Profile-Detail">
                                <span className="Profile-Detail-Icon">
                                    <CalendarIcon />
                                </span>

                                <div>
                                    <span className="Profile-Detail-Label">Member since</span>
                                    <span className="Profile-Detail-Value">{memberSince}</span>
                                </div>
                            </div>
                        </div>

                        <p className="Profile-Note">
                            Your password and authentication tokens are never shown on
                            this page.
                        </p>
                    </div>
                </section>

                <section
                    className="Profile-Diary"
                    aria-labelledby="profile-diary-title"
                    aria-busy={diaryLoading}
                >
                    <div className="Profile-Diary-Header">
                        <div>
                            <span className="Eyebrow">Private viewing diary</span>
                            <h2 id="profile-diary-title">Watched &amp; diary</h2>
                            <p>
                                Every viewing you log, from first watches to rewatches.
                                Only you can see this.
                            </p>
                        </div>

                        <Link
                            to="/diary"
                            className="Button Button--secondary Button--sm Profile-Diary-Open"
                        >
                            <BookOpenIcon />
                            Open diary &amp; stats
                            <ArrowRightIcon />
                        </Link>
                    </div>

                    {
                        diaryLoading && !diaryStats ? (
                            <div
                                className="Profile-Diary-Skeleton"
                                aria-label="Loading diary summary"
                            >
                                <div className="Profile-Diary-Stats">
                                    {
                                        Array.from({ length: 5 }).map((_, index) => (
                                            <div
                                                className="Skeleton-Block Profile-Diary-Skeleton-Tile"
                                                key={index}
                                            />
                                        ))
                                    }
                                </div>

                                <div className="Profile-Diary-Recent">
                                    <div className="Skeleton-Block Profile-Diary-Skeleton-Heading" />
                                    {
                                        Array.from({ length: 2 }).map((_, index) => (
                                            <div
                                                className="Profile-Diary-Skeleton-Row"
                                                key={index}
                                            >
                                                <div className="Skeleton-Block Profile-Diary-Skeleton-Poster" />
                                                <div className="Profile-Diary-Skeleton-Lines">
                                                    <div className="Skeleton-Block Profile-Diary-Skeleton-Title" />
                                                    <div className="Skeleton-Block Profile-Diary-Skeleton-Meta" />
                                                </div>
                                            </div>
                                        ))
                                    }
                                </div>
                            </div>
                        ) : diaryError && !diaryStats ? (
                            <div className="Profile-Diary-Error" role="alert">
                                <p>{diaryError}</p>
                                <button
                                    type="button"
                                    className="Button Button--ghost Button--sm"
                                    onClick={() => setDiaryReloadToken((current) => current + 1)}
                                >
                                    Try again
                                </button>
                            </div>
                        ) : diaryStats ? (
                            <>
                                <dl className="Profile-Diary-Stats">
                                    <div className="Profile-Diary-Stat">
                                        <dt className="Profile-Diary-Stat-Label">
                                            <BookOpenIcon />
                                            Total viewings
                                        </dt>
                                        <dd className="Profile-Diary-Stat-Value">
                                            {Number(diaryStats.totalEntries) || 0}
                                        </dd>
                                        <dd className="Profile-Diary-Stat-Hint">
                                            Logged entries
                                        </dd>
                                    </div>

                                    <div className="Profile-Diary-Stat">
                                        <dt className="Profile-Diary-Stat-Label">
                                            <FilmIcon />
                                            Movies
                                        </dt>
                                        <dd className="Profile-Diary-Stat-Value">
                                            {Number(diaryStats.uniqueMovies) || 0}
                                        </dd>
                                        <dd className="Profile-Diary-Stat-Hint">
                                            Unique films
                                        </dd>
                                    </div>

                                    <div className="Profile-Diary-Stat">
                                        <dt className="Profile-Diary-Stat-Label">
                                            <TvIcon />
                                            TV shows
                                        </dt>
                                        <dd className="Profile-Diary-Stat-Value">
                                            {Number(diaryStats.uniqueTvShows) || 0}
                                        </dd>
                                        <dd className="Profile-Diary-Stat-Hint">
                                            Unique series
                                        </dd>
                                    </div>

                                    <div className="Profile-Diary-Stat">
                                        <dt className="Profile-Diary-Stat-Label">
                                            <RewatchIcon />
                                            Rewatches
                                        </dt>
                                        <dd className="Profile-Diary-Stat-Value">
                                            {Number(diaryStats.totalRewatches) || 0}
                                        </dd>
                                        <dd className="Profile-Diary-Stat-Hint">
                                            Repeat viewings
                                        </dd>
                                    </div>

                                    <div className="Profile-Diary-Stat">
                                        <dt className="Profile-Diary-Stat-Label">
                                            <CalendarIcon />
                                            Viewing days
                                        </dt>
                                        <dd className="Profile-Diary-Stat-Value">
                                            {Number(diaryStats.viewingDays) || 0}
                                        </dd>
                                        <dd className="Profile-Diary-Stat-Hint">
                                            Days with a viewing
                                        </dd>
                                    </div>
                                </dl>

                                {
                                    diaryError && (
                                        <p className="Profile-Diary-Refresh" role="status">
                                            Couldn&apos;t refresh your diary summary.{" "}
                                            <button
                                                type="button"
                                                className="Profile-Diary-LinkButton"
                                                onClick={() => setDiaryReloadToken((current) => current + 1)}
                                            >
                                                Try again
                                            </button>
                                        </p>
                                    )
                                }

                                <div className="Profile-Diary-Recent">
                                    <div className="Profile-Diary-Recent-Head">
                                        <h3>Recently watched</h3>
                                        {
                                            diaryRecent.length > 0 && (
                                                <span>Latest {diaryRecent.length}</span>
                                            )
                                        }
                                    </div>

                                    {
                                        diaryRecent.length > 0 ? (
                                            <ul className="Profile-Diary-Recent-List">
                                                {
                                                    diaryRecent.map((entry) => {
                                                        const mediaType = entry.mediaType === "tv"
                                                            ? "tv"
                                                            : "movie"
                                                        const path = mediaType === "tv"
                                                            ? `/tv/${entry.tmdbId}`
                                                            : `/movie/${entry.tmdbId}`
                                                        const dateValue = entry.watchedDate
                                                            || toWatchedDateInput(entry)

                                                        return (
                                                            <li key={entry.id}>
                                                                <Link
                                                                    to={path}
                                                                    className="Profile-Diary-Recent-Item"
                                                                >
                                                                    <DiaryPoster
                                                                        src={entry.posterUrl}
                                                                        mediaType={mediaType}
                                                                        className="Profile-Diary-Recent-Poster"
                                                                    />

                                                                    <span className="Profile-Diary-Recent-Body">
                                                                        <span className="Profile-Diary-Recent-Title">
                                                                            {entry.title || "Untitled"}
                                                                        </span>

                                                                        <span className="Profile-Diary-Recent-Meta">
                                                                            <span>
                                                                                {mediaType === "tv" ? "TV show" : "Movie"}
                                                                            </span>
                                                                            <span aria-hidden="true">·</span>
                                                                            <span>
                                                                                {formatWatchedDateLocal(dateValue)}
                                                                            </span>
                                                                            <span aria-hidden="true">·</span>
                                                                            <span
                                                                                className={
                                                                                    entry.isRewatch
                                                                                        ? "Profile-Diary-Recent-Badge is-rewatch"
                                                                                        : "Profile-Diary-Recent-Badge"
                                                                                }
                                                                            >
                                                                                {getWatchBadgeLabel(entry)}
                                                                            </span>
                                                                        </span>
                                                                    </span>
                                                                </Link>
                                                            </li>
                                                        )
                                                    })
                                                }
                                            </ul>
                                        ) : (
                                            <div className="Profile-Diary-Empty">
                                                <BookOpenIcon />
                                                <div>
                                                    <p>No viewings logged yet.</p>
                                                    <span>
                                                        {diaryTotalEntries > 0
                                                            ? "Your latest viewings will appear here."
                                                            : "Open any movie or TV show and choose “Mark watched” to start your private diary."}
                                                    </span>
                                                </div>
                                                <div className="Profile-Diary-Empty-Actions">
                                                    <Link
                                                        to="/movies"
                                                        className="Button Button--ghost Button--sm"
                                                    >
                                                        Browse movies
                                                    </Link>
                                                    <Link
                                                        to="/tv"
                                                        className="Button Button--ghost Button--sm"
                                                    >
                                                        Browse TV shows
                                                    </Link>
                                                </div>
                                            </div>
                                        )
                                    }
                                </div>
                            </>
                        ) : null
                    }
                </section>
            </main>

            <SiteFooter />

            {cropSource && (
                <ImageCropper
                    key={cropSource.url}
                    src={cropSource.url}
                    fileName={cropSource.fileName}
                    busy={uploading}
                    error={uploadError}
                    onCancel={handleCropCancel}
                    onConfirm={handleCropConfirm}
                />
            )}
        </div>
    )
}

export default Profile
