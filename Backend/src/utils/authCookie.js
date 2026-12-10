import jwt from "jsonwebtoken"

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

// Base options for both cookies. Clearing a cookie must use the same
// httpOnly/secure/sameSite/path values so browsers match and remove it.
export const authCookieOptions = Object.freeze({
    httpOnly: true,
    secure: getSecure(),
    sameSite,
    path: "/"
})

// Derive the browser cookie lifetime from the signed token's own exp claim.
// This keeps each cookie from outliving its JWT, regardless of whether the
// configured expiry is a number of seconds or a value such as "15m" or "10d".
const getTokenMaxAge = (token) => {
    if (!token) return null

    const decoded = jwt.decode(token)

    if (!decoded || typeof decoded !== "object" || !Number.isFinite(decoded.exp)) {
        return null
    }

    return Math.max(0, (decoded.exp * 1000) - Date.now())
}

export const getAuthCookieOptions = (token) => {
    const maxAge = getTokenMaxAge(token)

    if (maxAge === null) {
        return { ...authCookieOptions }
    }

    return {
        ...authCookieOptions,
        maxAge
    }
}
