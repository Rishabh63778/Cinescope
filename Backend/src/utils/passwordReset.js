import crypto from "node:crypto"
import { readEnv } from "./env.js"

// 32 random bytes = 256 bits of entropy. The raw token is only ever sent in
// the reset email; MongoDB stores the SHA-256 hash.
export const PASSWORD_RESET_TOKEN_BYTES = 32
export const PASSWORD_RESET_TTL_MINUTES = 15
export const PASSWORD_RESET_TTL_MS = PASSWORD_RESET_TTL_MINUTES * 60 * 1000
export const PASSWORD_RESET_TOKEN_PATTERN = /^[a-f0-9]{64}$/

export const FORGOT_PASSWORD_GENERIC_MESSAGE =
    "If an account with that email exists, a password reset link has been sent."
export const RESET_TOKEN_INVALID_MESSAGE =
    "This password reset link is invalid or has expired. Please request a new password reset link."
export const RESET_PASSWORD_SUCCESS_MESSAGE =
    "Your password has been reset successfully. Please sign in with your new password."
export const FORGOT_PASSWORD_RATE_LIMIT_MESSAGE =
    "Too many password reset requests. Please try again later."
export const RESET_PASSWORD_RATE_LIMIT_MESSAGE =
    "Too many password reset attempts. Please try again later."

export const generatePasswordResetToken = () => (
    crypto.randomBytes(PASSWORD_RESET_TOKEN_BYTES).toString("hex")
)

export const hashPasswordResetToken = (token) => (
    crypto.createHash("sha256").update(String(token)).digest("hex")
)

export const getPasswordResetExpiry = (now = Date.now()) => (
    new Date(now + PASSWORD_RESET_TTL_MS)
)

export const isValidPasswordResetToken = (token) => (
    typeof token === "string" && PASSWORD_RESET_TOKEN_PATTERN.test(token)
)

const getFrontendUrl = () => {
    const configured = readEnv("FRONTEND_URL")

    if (!configured) {
        throw new Error("FRONTEND_URL is not configured")
    }

    let parsed

    try {
        parsed = new URL(configured)
    } catch {
        throw new Error("FRONTEND_URL is not a valid URL")
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error("FRONTEND_URL must use http or https")
    }

    const origin = parsed.origin

    if (parsed.search || parsed.hash) {
        throw new Error("FRONTEND_URL must not contain a query string or hash")
    }

    return origin
}

export const buildPasswordResetUrl = (token) => (
    `${getFrontendUrl()}/reset-password/${encodeURIComponent(token)}`
)
