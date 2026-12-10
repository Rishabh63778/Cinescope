const VALID_SAME_SITE = new Set(["lax", "strict", "none"])

// Render sets NODE_ENV=production automatically for Node services.
const isProduction = process.env.NODE_ENV === "production"

const getSameSite = () => {
    const configured = String(process.env.AUTH_COOKIE_SAME_SITE || "")
        .trim()
        .toLowerCase()

    if (VALID_SAME_SITE.has(configured)) {
        return configured
    }

    // The Vercel frontend and Render API are on different sites in
    // production, so a Lax cookie is never sent on authenticated XHR/fetch
    // requests. SameSite=None; Secure is required for cross-site cookies.
    return isProduction ? "none" : "lax"
}

const sameSite = getSameSite()

const getSecure = () => {
    // Browsers reject SameSite=None cookies that are not Secure.
    if (sameSite === "none") return true

    const configured = String(process.env.AUTH_COOKIE_SECURE || "")
        .trim()
        .toLowerCase()

    if (configured === "true") return true
    if (configured === "false") return false

    return isProduction
}

export const authCookieOptions = Object.freeze({
    httpOnly: true,
    secure: getSecure(),
    sameSite,
    path: "/"
})
