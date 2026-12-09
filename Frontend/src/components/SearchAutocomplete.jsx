import { useEffect, useId, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import api from "../api/axios.js"
import {
    CloseIcon,
    FilmIcon,
    SearchIcon,
    TvIcon,
    UserIcon
} from "./Icons.jsx"

const MIN_QUERY_LENGTH = 2
const SUGGESTION_DEBOUNCE_MS = 260

const RESULT_PATHS = {
    movie: (id) => `/movie/${id}`,
    tv: (id) => `/tv/${id}`,
    person: (id) => `/person/${id}`
}

const RESULT_ICONS = {
    movie: FilmIcon,
    tv: TvIcon,
    person: UserIcon
}

function SearchAutocomplete({ initialValue = "" }) {
    const [value, setValue] = useState(initialValue)
    const [suggestions, setSuggestions] = useState([])
    const [resultQuery, setResultQuery] = useState("")
    const [loading, setLoading] = useState(false)
    const [open, setOpen] = useState(false)
    const [activeIndex, setActiveIndex] = useState(-1)

    const formRef = useRef(null)
    const inputRef = useRef(null)
    const navigate = useNavigate()
    const listId = useId()

    const query = value.trim()
    const canSearch = query.length >= MIN_QUERY_LENGTH
    const visibleSuggestions = resultQuery === query ? suggestions : []
    const isThinking = canSearch && (loading || resultQuery !== query)

    useEffect(() => {
        if (!canSearch) {
            return undefined
        }

        let cancelled = false
        const controller = new AbortController()

        const timer = window.setTimeout(async () => {
            setLoading(true)

            try {
                const response = await api.get("/search/suggestions", {
                    params: { query },
                    signal: controller.signal
                })

                if (cancelled) return

                setSuggestions(response.data?.data?.results || [])
                setResultQuery(query)
                setActiveIndex(-1)
            } catch (error) {
                if (cancelled) return

                if (error.code === "ERR_CANCELED" || error.name === "CanceledError") {
                    return
                }

                setSuggestions([])
                setResultQuery(query)
            } finally {
                if (!cancelled) setLoading(false)
            }
        }, SUGGESTION_DEBOUNCE_MS)

        return () => {
            cancelled = true
            window.clearTimeout(timer)
            controller.abort()
        }
    }, [canSearch, query])

    useEffect(() => {
        if (!open) return undefined

        const handlePointerDown = (event) => {
            if (!formRef.current?.contains(event.target)) {
                setOpen(false)
                setActiveIndex(-1)
            }
        }

        document.addEventListener("pointerdown", handlePointerDown)

        return () => document.removeEventListener("pointerdown", handlePointerDown)
    }, [open])

    const closeSuggestions = () => {
        setOpen(false)
        setActiveIndex(-1)
    }

    const goToSuggestion = (suggestion) => {
        const buildPath = RESULT_PATHS[suggestion.type]

        if (!buildPath) return

        closeSuggestions()
        navigate(buildPath(suggestion.id))
    }

    const goToSearch = (searchQuery = query) => {
        closeSuggestions()

        if (!searchQuery) {
            navigate("/search")
            return
        }

        navigate(`/search?q=${encodeURIComponent(searchQuery)}`)
    }

    const handleSubmit = (event) => {
        event.preventDefault()

        if (activeIndex >= 0 && visibleSuggestions[activeIndex]) {
            goToSuggestion(visibleSuggestions[activeIndex])
            return
        }

        goToSearch()
    }

    const handleKeyDown = (event) => {
        if (event.key === "Escape") {
            closeSuggestions()
            return
        }

        if (!canSearch) return

        if (event.key === "ArrowDown") {
            event.preventDefault()
            setOpen(true)
            setActiveIndex((current) => {
                if (visibleSuggestions.length === 0) return -1
                return current < visibleSuggestions.length - 1 ? current + 1 : 0
            })
            return
        }

        if (event.key === "ArrowUp") {
            event.preventDefault()
            setActiveIndex((current) => {
                if (visibleSuggestions.length === 0) return -1
                return current > 0 ? current - 1 : visibleSuggestions.length - 1
            })
            return
        }

        if (event.key === "Enter" && activeIndex >= 0) {
            event.preventDefault()

            const suggestion = visibleSuggestions[activeIndex]

            if (suggestion) goToSuggestion(suggestion)
        }
    }

    const showDropdown = open && canSearch
    const showEmptyState = showDropdown && !isThinking && visibleSuggestions.length === 0

    return (
        <form
            ref={formRef}
            className="Navbar-Search"
            role="search"
            onSubmit={handleSubmit}
        >
            <label className="Sr-Only" htmlFor="global-search">
                Search movies, TV shows and people
            </label>

            <SearchIcon className="Navbar-Search-Icon" />

            <input
                id="global-search"
                ref={inputRef}
                type="search"
                value={value}
                onChange={(event) => {
                    setValue(event.target.value)
                    setOpen(true)
                }}
                onFocus={() => {
                    if (canSearch) setOpen(true)
                }}
                onKeyDown={handleKeyDown}
                placeholder="Search movies, TV, people"
                autoComplete="off"
                spellCheck="false"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={showDropdown}
                aria-controls={showDropdown ? listId : undefined}
                aria-activedescendant={
                    showDropdown && activeIndex >= 0
                        ? `${listId}-option-${activeIndex}`
                        : undefined
                }
            />

            {
                value && (
                    <button
                        type="button"
                        className="Navbar-Search-Clear"
                        onClick={() => {
                            setValue("")
                            setSuggestions([])
                            setResultQuery("")
                            closeSuggestions()
                            inputRef.current?.focus()
                        }}
                        aria-label="Clear search"
                    >
                        <CloseIcon />
                    </button>
                )
            }

            {
                showDropdown && (
                    <div className="Search-Suggestions" id={listId} role="listbox">
                        {
                            isThinking ? (
                                <div className="Search-Suggestions-Loading" role="status">
                                    <span className="Skeleton-Block" />
                                    <span className="Skeleton-Block" />
                                    <span className="Skeleton-Block" />
                                </div>
                            ) : visibleSuggestions.length > 0 ? (
                                <>
                                    <p className="Search-Suggestions-Label">
                                        Quick results
                                    </p>

                                    <ul className="Search-Suggestions-List">
                                        {
                                            visibleSuggestions.map((suggestion, index) => {
                                                const Icon = RESULT_ICONS[suggestion.type] || SearchIcon
                                                const imageUrl = suggestion.posterUrl
                                                    || suggestion.profileUrl
                                                    || null

                                                return (
                                                    <li key={`${suggestion.type}-${suggestion.id}`}>
                                                        <button
                                                            type="button"
                                                            id={`${listId}-option-${index}`}
                                                            role="option"
                                                            aria-selected={activeIndex === index}
                                                            className={
                                                                activeIndex === index
                                                                    ? "Search-Suggestion is-active"
                                                                    : "Search-Suggestion"
                                                            }
                                                            onMouseEnter={() => setActiveIndex(index)}
                                                            onMouseDown={(event) => event.preventDefault()}
                                                            onClick={() => goToSuggestion(suggestion)}
                                                        >
                                                            <span className="Search-Suggestion-Thumb">
                                                                {
                                                                    imageUrl ? (
                                                                        <img
                                                                            src={imageUrl}
                                                                            alt=""
                                                                            loading="lazy"
                                                                        />
                                                                    ) : (
                                                                        <span className="Search-Suggestion-Icon">
                                                                            <Icon />
                                                                        </span>
                                                                    )
                                                                }
                                                            </span>

                                                            <span className="Search-Suggestion-Text">
                                                                <strong>{suggestion.title}</strong>
                                                                <span>
                                                                    {suggestion.subtitle}
                                                                    {suggestion.year ? ` · ${suggestion.year}` : ""}
                                                                    {
                                                                        suggestion.knownForText
                                                                            ? ` · ${suggestion.knownForText}`
                                                                            : ""
                                                                    }
                                                                </span>
                                                            </span>

                                                            <span className={`Search-Suggestion-Type Search-Suggestion-Type--${suggestion.type}`}>
                                                                {
                                                                    suggestion.type === "tv"
                                                                        ? "TV"
                                                                        : suggestion.type === "person"
                                                                            ? "Person"
                                                                            : "Movie"
                                                                }
                                                            </span>
                                                        </button>
                                                    </li>
                                                )
                                            })
                                        }
                                    </ul>

                                    <button
                                        type="button"
                                        className="Search-Suggestions-All"
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={() => goToSearch()}
                                    >
                                        <SearchIcon />
                                        See all results for “{query}”
                                    </button>
                                </>
                            ) : showEmptyState ? (
                                <p className="Search-Suggestions-Empty">
                                    No quick matches for “{query}”.
                                    <button
                                        type="button"
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={() => goToSearch()}
                                    >
                                        Search all results
                                    </button>
                                </p>
                            ) : null
                        }
                    </div>
                )
            }
        </form>
    )
}

export default SearchAutocomplete
