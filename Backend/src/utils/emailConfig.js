import { isValidEmail } from "./validation.js"
import { readEnv } from "./env.js"

const PLACEHOLDER_DOMAINS = new Set([
    "your-verified-domain.com",
    "yourdomain.com",
    "example.com"
])

const PLACEHOLDER_SENDERS = new Set([
    "no-reply@your-verified-domain.com",
    "no-reply@yourdomain.com"
])

const EMAIL_PATTERN = /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/

const stripDisplayNameQuotes = (value) => {
    const trimmed = value.trim()

    if (
        trimmed.length >= 2
        && trimmed.startsWith('"')
        && trimmed.endsWith('"')
    ) {
        return trimmed.slice(1, -1).trim()
    }

    return trimmed
}

// Accepts the formats Resend accepts:
//   no-reply@example.com
//   CineScope <no-reply@example.com>
//   "CineScope" <no-reply@example.com>
export const parseEmailFrom = (value) => {
    const raw = String(value ?? "").trim()

    if (!raw) {
        return {
            valid: false,
            issue: "EMAIL_FROM is missing",
            from: null,
            address: null,
            domain: null
        }
    }

    const bracketMatch = raw.match(/^(.*?)<([^<>]+)>$/)
    const displayName = bracketMatch
        ? stripDisplayNameQuotes(bracketMatch[1])
        : ""
    const address = (bracketMatch ? bracketMatch[2] : raw)
        .trim()
        .toLowerCase()

    if (!EMAIL_PATTERN.test(address) || !isValidEmail(address)) {
        return {
            valid: false,
            issue: "EMAIL_FROM is not a valid email address",
            from: null,
            address: null,
            domain: null
        }
    }

    const domain = address.slice(address.lastIndexOf("@") + 1)

    if (
        PLACEHOLDER_DOMAINS.has(domain)
        || PLACEHOLDER_SENDERS.has(address)
    ) {
        return {
            valid: false,
            issue: "EMAIL_FROM still uses the placeholder domain from .env.example",
            from: null,
            address,
            domain
        }
    }

    return {
        valid: true,
        issue: null,
        from: displayName ? `${displayName} <${address}>` : address,
        address,
        domain
    }
}

const normalizeFrontendUrl = () => {
    const configured = readEnv("FRONTEND_URL")

    if (!configured) {
        return {
            valid: false,
            issue: "FRONTEND_URL is missing",
            origin: null
        }
    }

    try {
        const parsed = new URL(configured)

        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            return {
                valid: false,
                issue: "FRONTEND_URL must use http or https",
                origin: null
            }
        }

        if (parsed.search || parsed.hash) {
            return {
                valid: false,
                issue: "FRONTEND_URL must not contain a query string or hash",
                origin: null
            }
        }

        return {
            valid: true,
            issue: null,
            origin: parsed.origin
        }
    }
    catch {
        return {
            valid: false,
            issue: "FRONTEND_URL is not a valid URL",
            origin: null
        }
    }
}

export const getEmailConfigurationStatus = () => {
    const apiKey = readEnv("RESEND_API_KEY")
    const from = parseEmailFrom(readEnv("EMAIL_FROM"))
    const frontend = normalizeFrontendUrl()
    const issues = []
    const warnings = []

    if (!apiKey) {
        issues.push("RESEND_API_KEY is missing")
    }
    else if (!apiKey.startsWith("re_")) {
        issues.push("RESEND_API_KEY does not look like a Resend API key")
    }

    if (!from.valid) {
        issues.push(from.issue)
    }

    if (!frontend.valid) {
        issues.push(frontend.issue)
    }

    if (from.valid && from.domain === "resend.dev") {
        warnings.push(
            "EMAIL_FROM uses onboarding@resend.dev; Resend only delivers test emails to the Resend account owner until a domain is verified"
        )
    }

    if (
        process.env.NODE_ENV === "production"
        && frontend.valid
        && (frontend.origin.includes("localhost") || frontend.origin.includes("127.0.0.1"))
    ) {
        warnings.push("FRONTEND_URL points to localhost in production")
    }

    return {
        configured: issues.length === 0,
        issues,
        warnings,
        senderAddress: from.address,
        senderDomain: from.domain,
        from: from.from,
        frontendOrigin: frontend.origin
    }
}

export const logEmailConfigurationStatus = () => {
    const status = getEmailConfigurationStatus()

    if (!status.configured) {
        console.error(
            `[EMAIL] Configuration incomplete: ${status.issues.join("; ")}`
        )
    }
    else {
        console.info(
            `[EMAIL] Configuration ready provider=resend senderDomain=${status.senderDomain} frontendOrigin=${status.frontendOrigin}`
        )
    }

    for (const warning of status.warnings) {
        console.warn(`[EMAIL] Configuration warning: ${warning}`)
    }

    return status
}

const EMAIL_LIKE_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const URL_LIKE_PATTERN = /https?:\/\/[^\s"'<>]+/gi
const RAW_TOKEN_PATTERN = /\b[a-f0-9]{64}\b/gi
const RESEND_KEY_PATTERN = /\bre_[A-Za-z0-9_-]{16,}\b/g

// Provider error messages can contain the recipient address or a reset URL.
// Keep only the diagnostic shape of the message for application logs.
export const sanitizeDiagnosticText = (value, maxLength = 300) => (
    String(value ?? "")
        .replace(EMAIL_LIKE_PATTERN, "[redacted-email]")
        .replace(URL_LIKE_PATTERN, "[redacted-url]")
        .replace(RAW_TOKEN_PATTERN, "[redacted-token]")
        .replace(RESEND_KEY_PATTERN, "[redacted-api-key]")
        .replace(/[\r\n\t]+/g, " ")
        .replace(/\s{2,}/g, " ")
        .trim()
        .slice(0, maxLength)
)
