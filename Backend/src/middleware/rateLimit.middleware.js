import { ipKeyGenerator, rateLimit } from "express-rate-limit"
import { normalizeEmail } from "../utils/validation.js"
import {
    FORGOT_PASSWORD_RATE_LIMIT_MESSAGE,
    RESET_PASSWORD_RATE_LIMIT_MESSAGE
} from "../utils/passwordReset.js"

const FIFTEEN_MINUTES = 15 * 60 * 1000

const createLimiter = ({ limit, keyGenerator, message }) => rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator,
    handler: (req, res) => res.status(429).json({
        statuscode: 429,
        success: false,
        message,
        data: null,
        errors: []
    })
})

const getIpKey = (req) => ipKeyGenerator(req.ip || "unknown")

// A broad per-IP cap stops an attacker from cycling through many addresses.
export const forgotPasswordIpLimiter = createLimiter({
    limit: 30,
    keyGenerator: getIpKey,
    message: FORGOT_PASSWORD_RATE_LIMIT_MESSAGE
})

// The tighter cap prevents repeated reset emails for one account and keeps
// the endpoint from being used to spam a single inbox.
export const forgotPasswordEmailLimiter = createLimiter({
    limit: 5,
    keyGenerator: (req) => (
        `${getIpKey(req)}:${normalizeEmail(req.body?.email) || "unknown"}`
    ),
    message: FORGOT_PASSWORD_RATE_LIMIT_MESSAGE
})

// Reset attempts are limited per IP. Tokens have 256 bits of entropy, so
// online guessing is infeasible; this mainly prevents CPU abuse from bcrypt.
export const resetPasswordLimiter = createLimiter({
    limit: 10,
    keyGenerator: getIpKey,
    message: RESET_PASSWORD_RATE_LIMIT_MESSAGE
})

export const resetPasswordStatusLimiter = createLimiter({
    limit: 30,
    keyGenerator: getIpKey,
    message: RESET_PASSWORD_RATE_LIMIT_MESSAGE
})

// Watch-provider lookups are cached server-side, but a generous per-IP cap
// still protects the shared TMDB quota from scripted traffic.
export const watchProvidersLimiter = createLimiter({
    limit: 600,
    keyGenerator: getIpKey,
    message: "Too many streaming availability requests. Please try again shortly."
})

// Diary traffic is limited per authenticated account (falling back to IP),
// so one signed-in user cannot exhaust the shared TMDB/database capacity.
const getDiaryUserKey = (req) => {
    const userId = req.user?._id

    return userId
        ? `diary:${String(userId)}`
        : getIpKey(req)
}

export const diaryReadLimiter = createLimiter({
    limit: 300,
    keyGenerator: getDiaryUserKey,
    message: "Too many diary requests. Please try again shortly."
})

export const diaryWriteLimiter = createLimiter({
    limit: 120,
    keyGenerator: getDiaryUserKey,
    message: "Too many diary changes. Please try again shortly."
})

export const diaryStatsLimiter = createLimiter({
    limit: 120,
    keyGenerator: getDiaryUserKey,
    message: "Too many diary statistics requests. Please try again shortly."
})

// Recommendation requests fan out to several TMDB endpoints per section, so
// they are capped per authenticated account while still leaving room for the
// five sections of the recommendations page to load independently.
export const recommendationsLimiter = createLimiter({
    limit: 180,
    keyGenerator: (req) => {
        const userId = req.user?._id

        return userId
            ? `recommendations:${String(userId)}`
            : getIpKey(req)
    },
    message: "Too many recommendation requests. Please try again shortly."
})
