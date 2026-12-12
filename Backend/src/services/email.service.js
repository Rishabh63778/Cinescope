import { Resend } from "resend"
import { buildPasswordResetEmail } from "../templates/passwordResetEmail.js"
import { PASSWORD_RESET_TTL_MINUTES } from "../utils/passwordReset.js"

export class EmailConfigurationError extends Error {
    constructor() {
        super("Email delivery is not configured")
        this.name = "EmailConfigurationError"
    }
}

export class EmailDeliveryError extends Error {
    constructor() {
        super("Email delivery failed")
        this.name = "EmailDeliveryError"
    }
}

let resendClient = null
let resendApiKey = null

const getResendClient = () => {
    const apiKey = String(process.env.RESEND_API_KEY || "").trim()

    if (!apiKey) {
        throw new EmailConfigurationError()
    }

    if (!resendClient || resendApiKey !== apiKey) {
        resendClient = new Resend(apiKey)
        resendApiKey = apiKey
    }

    return resendClient
}

export const sendPasswordResetEmail = async ({ to, resetUrl }) => {
    const from = String(process.env.EMAIL_FROM || "").trim()

    if (!from) {
        throw new EmailConfigurationError()
    }

    const client = getResendClient()
    const { subject, html, text } = buildPasswordResetEmail({
        resetUrl,
        expiresInMinutes: PASSWORD_RESET_TTL_MINUTES
    })

    let result

    try {
        result = await client.emails.send({
            from,
            to,
            subject,
            html,
            text
        })
    } catch {
        // Provider/network errors are normalised so callers never log
        // request details that could contain the recipient or reset URL.
        throw new EmailDeliveryError()
    }

    if (result?.error || !result?.data?.id) {
        throw new EmailDeliveryError()
    }

    return result.data.id
}
