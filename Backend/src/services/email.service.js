import { Resend } from "resend"
import { buildPasswordResetEmail } from "../templates/passwordResetEmail.js"
import { PASSWORD_RESET_TTL_MINUTES } from "../utils/passwordReset.js"
import { readEnv } from "../utils/env.js"
import {
    getEmailConfigurationStatus,
    sanitizeDiagnosticText
} from "../utils/emailConfig.js"

const PROVIDER_TIMEOUT_MS = 10_000

export class EmailConfigurationError extends Error {
    constructor(issues = []) {
        super("Email delivery is not configured")
        this.name = "EmailConfigurationError"
        this.issues = issues
    }
}

export class EmailDeliveryError extends Error {
    constructor({ code = "delivery_failed", statusCode = null, message = "" } = {}) {
        super("Email delivery failed")
        this.name = "EmailDeliveryError"
        this.code = code
        this.statusCode = statusCode
        this.safeMessage = sanitizeDiagnosticText(message)
    }
}

let resendClient = null
let resendApiKey = null

const getResendClient = () => {
    const apiKey = readEnv("RESEND_API_KEY")

    if (!apiKey) {
        throw new EmailConfigurationError(["RESEND_API_KEY is missing"])
    }

    if (!resendClient || resendApiKey !== apiKey) {
        resendClient = new Resend(apiKey)
        resendApiKey = apiKey
    }

    return resendClient
}

const getConfiguredEmail = () => {
    const status = getEmailConfigurationStatus()

    if (!status.configured) {
        throw new EmailConfigurationError(status.issues)
    }

    return {
        client: getResendClient(),
        from: status.from
    }
}

const safeErrorCode = (value) => {
    const code = String(value || "").trim()

    return /^[a-z0-9_.-]{1,96}$/i.test(code)
        ? code
        : "provider_error"
}

const sendWithResend = async ({
    client,
    from,
    to,
    subject,
    html,
    text
}) => {
    let result

    try {
        result = await client.emails.send(
            {
                from,
                to,
                subject,
                html,
                text
            },
            {
                signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS)
            }
        )
    }
    catch (error) {
        const code = ["TimeoutError", "AbortError"].includes(error?.name)
            ? "provider_timeout"
            : safeErrorCode(error?.code || error?.name)

        throw new EmailDeliveryError({
            code,
            message: error?.message || "Provider request threw an error"
        })
    }

    if (result?.error) {
        throw new EmailDeliveryError({
            code: safeErrorCode(result.error.name),
            statusCode: Number.isInteger(result.error.statusCode)
                ? result.error.statusCode
                : null,
            message: result.error.message || "Provider rejected the request"
        })
    }

    if (!result?.data?.id) {
        throw new EmailDeliveryError({
            code: "missing_message_id",
            message: "Provider response did not include a message id"
        })
    }

    return result.data.id
}

export const sendPasswordResetEmail = async ({ to, resetUrl }) => {
    const { client, from } = getConfiguredEmail()
    const { subject, html, text } = buildPasswordResetEmail({
        resetUrl,
        expiresInMinutes: PASSWORD_RESET_TTL_MINUTES
    })

    return sendWithResend({
        client,
        from,
        to,
        subject,
        html,
        text
    })
}

export const sendEmailConfigurationTest = async ({ to }) => {
    const { client, from } = getConfiguredEmail()
    const subject = "CineScope email delivery test"
    const text = [
        "CineScope",
        "",
        "This is a test message from the CineScope email configuration doctor.",
        "",
        "If you received this message, Resend accepted the request and the sender configuration is working.",
        "",
        "This message is not a password reset email."
    ].join("\n")
    const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px;background:#08090b;color:#f5f2ec;font-family:Arial,sans-serif;">
    <div style="max-width:520px;margin:0 auto;padding:24px;background:#111419;border:1px solid #262b33;border-radius:16px;">
        <div style="font-size:20px;font-weight:800;color:#f5f2ec;">CineScope<span style="color:#e8b25c;">.</span></div>
        <h1 style="font-size:22px;margin:20px 0 12px;">Email delivery test</h1>
        <p style="font-size:14px;line-height:1.7;color:#b9b7b2;">
            This is a test message from the CineScope email configuration doctor.
            If you received it, Resend accepted the request and the sender configuration is working.
        </p>
        <p style="font-size:13px;line-height:1.7;color:#8d9199;">
            This message is not a password reset email.
        </p>
    </div>
</body>
</html>`

    return sendWithResend({
        client,
        from,
        to,
        subject,
        html,
        text
    })
}
