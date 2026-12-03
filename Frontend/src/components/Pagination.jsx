const buildPageItems = (currentPage, totalPages) => {
    const pages = new Set([1, totalPages, currentPage])

    if (currentPage <= 3) {
        pages.add(2)
        pages.add(3)
        pages.add(4)
    }

    if (currentPage >= totalPages - 2) {
        pages.add(totalPages - 1)
        pages.add(totalPages - 2)
        pages.add(totalPages - 3)
    }

    pages.add(currentPage - 1)
    pages.add(currentPage + 1)

    const sorted = Array.from(pages)
        .filter((page) => page >= 1 && page <= totalPages)
        .sort((a, b) => a - b)

    return sorted.reduce((items, page, index) => {
        const previous = sorted[index - 1]

        if (previous && page - previous > 1) {
            items.push({
                type: "gap",
                key: `gap-${previous}-${page}`
            })
        }

        items.push({
            type: "page",
            key: page,
            page
        })

        return items
    }, [])
}

function Pagination({
    page,
    totalPages,
    onChange,
    disabled = false,
    ariaLabel = "Movie list pages"
}) {
    if (!Number.isFinite(totalPages) || totalPages <= 1) return null

    const currentPage = Math.min(Math.max(page, 1), totalPages)
    const items = buildPageItems(currentPage, totalPages)

    const goTo = (nextPage) => {
        if (disabled) return

        const safePage = Math.min(Math.max(nextPage, 1), totalPages)

        if (safePage !== currentPage) {
            onChange(safePage)
        }
    }

    return (
        <nav className="Pagination" aria-label={ariaLabel}>
            <button
                type="button"
                className="Pagination-Arrow"
                onClick={() => goTo(currentPage - 1)}
                disabled={disabled || currentPage === 1}
                aria-label="Previous page"
            >
                ← Previous
            </button>

            <div className="Pagination-Pages">
                {
                    items.map((item) => (
                        item.type === "gap" ? (
                            <span className="Pagination-Gap" key={item.key} aria-hidden="true">
                                …
                            </span>
                        ) : (
                            <button
                                type="button"
                                key={item.key}
                                className={`Pagination-Page ${item.page === currentPage ? "Active" : ""}`}
                                onClick={() => goTo(item.page)}
                                disabled={disabled}
                                aria-label={`Page ${item.page}`}
                                aria-current={item.page === currentPage ? "page" : undefined}
                            >
                                {item.page}
                            </button>
                        )
                    ))
                }
            </div>

            <span className="Pagination-Summary">
                Page {currentPage} of {totalPages}
            </span>

            <button
                type="button"
                className="Pagination-Arrow"
                onClick={() => goTo(currentPage + 1)}
                disabled={disabled || currentPage === totalPages}
                aria-label="Next page"
            >
                Next →
            </button>
        </nav>
    )
}

export default Pagination
