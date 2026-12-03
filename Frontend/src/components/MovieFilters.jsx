import { useState } from "react"
import { EMPTY_FILTERS, MIN_RATING_OPTIONS, SORT_OPTIONS } from "../constants/movieLists.js"

const buildYearOptions = () => {
    const currentYear = new Date().getFullYear()
    const firstYear = 1900

    return Array.from(
        { length: currentYear - firstYear + 1 },
        (_, index) => currentYear - index
    )
}

const YEAR_OPTIONS = buildYearOptions()

function MovieFilters({
    genres = [],
    languages = [],
    values = EMPTY_FILTERS,
    isGenrePage = false,
    defaultSortLabel = "popularity",
    onApply,
    onReset,
    disabled = false
}) {
    const [draft, setDraft] = useState(() => ({
        genre: values.genre || "",
        year: values.year || "",
        minRating: values.minRating || "",
        language: values.language || "",
        sortBy: values.sortBy || ""
    }))

    const updateField = (field) => (event) => {
        const { value } = event.target

        setDraft((current) => ({
            ...current,
            [field]: value
        }))
    }

    const handleSubmit = (event) => {
        event.preventDefault()
        onApply(draft)
    }

    const handleReset = () => {
        setDraft(EMPTY_FILTERS)
        onReset()
    }

    const activeFilterCount = [
        !isGenrePage && values.genre,
        values.year,
        values.minRating,
        values.language,
        values.sortBy
    ].filter(Boolean).length

    return (
        <form className="Movie-Filters" onSubmit={handleSubmit}>
            <div className="Movie-Filters-Header">
                <div>
                    <span className="Eyebrow">Refine</span>
                    <h2>Filter &amp; sort</h2>
                    <p>Combine a few details to find exactly what you’re in the mood for.</p>
                </div>

                {
                    activeFilterCount > 0 && (
                        <span className="Badge Badge--accent Movie-Filters-Count">
                            {activeFilterCount} active
                        </span>
                    )
                }
            </div>

            <div className="Movie-Filters-Grid">
                {
                    !isGenrePage && (
                        <label className="Filter-Field">
                            <span>Genre</span>
                            <select
                                className="Select"
                                value={draft.genre}
                                onChange={updateField("genre")}
                                disabled={disabled}
                            >
                                <option value="">All genres</option>
                                {
                                    genres.map((genre) => (
                                        <option value={genre.id} key={genre.id}>
                                            {genre.name}
                                        </option>
                                    ))
                                }
                            </select>
                        </label>
                    )
                }

                <label className="Filter-Field">
                    <span>Release year</span>
                    <select
                        className="Select"
                        value={draft.year}
                        onChange={updateField("year")}
                        disabled={disabled}
                    >
                        <option value="">Any year</option>
                        {
                            YEAR_OPTIONS.map((year) => (
                                <option value={year} key={year}>
                                    {year}
                                </option>
                            ))
                        }
                    </select>
                </label>

                <label className="Filter-Field">
                    <span>Minimum rating</span>
                    <select
                        className="Select"
                        value={draft.minRating}
                        onChange={updateField("minRating")}
                        disabled={disabled}
                    >
                        <option value="">Any rating</option>
                        {
                            MIN_RATING_OPTIONS.map((rating) => (
                                <option value={rating} key={rating}>
                                    {rating}+ TMDB
                                </option>
                            ))
                        }
                    </select>
                </label>

                <label className="Filter-Field">
                    <span>Language</span>
                    <select
                        className="Select"
                        value={draft.language}
                        onChange={updateField("language")}
                        disabled={disabled}
                    >
                        <option value="">Any language</option>
                        {
                            languages.map((language) => (
                                <option value={language.code} key={language.code}>
                                    {language.name}
                                </option>
                            ))
                        }
                    </select>
                </label>

                <label className="Filter-Field">
                    <span>Sort by</span>
                    <select
                        className="Select"
                        value={draft.sortBy}
                        onChange={updateField("sortBy")}
                        disabled={disabled}
                    >
                        {
                            SORT_OPTIONS.map((option) => (
                                <option value={option.value} key={option.value || "default"}>
                                    {
                                        option.value
                                            ? option.label
                                            : `Default (${defaultSortLabel})`
                                    }
                                </option>
                            ))
                        }
                    </select>
                </label>
            </div>

            <div className="Movie-Filters-Actions">
                <button
                    type="submit"
                    className="Button Button--primary Filter-Apply"
                    disabled={disabled}
                >
                    Apply filters
                </button>

                <button
                    type="button"
                    className="Button Button--ghost Filter-Reset"
                    onClick={handleReset}
                    disabled={disabled}
                >
                    Clear filters
                </button>
            </div>
        </form>
    )
}

export default MovieFilters
