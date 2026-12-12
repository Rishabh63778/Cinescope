import "dotenv/config"
import { Resend } from "resend"
import { readEnv } from "../utils/env.js"
import { isValidEmail } from "../utils/validation.js"
import {
    logEmailConfigurationStatus,
    sanitizeDiagnosticText
} from "../utils/emailConfig.js"
import { sendEmailConfigurationTest } from "../services/email.service.js"

const status = logEmailConfigurationStatus()
const sendTo = process.argv
    .find((argument) => argument.startsWith("--send-to="))
    ?.slice("--send-to=".length)

console.info(
    `[EMAIL] Doctor summary provider=resend configured=${status.configured} sender=${status.senderAddress || "none"} frontendOrigin=${status.frontendOrigin || "none"}`
)

if (!status.configured) {
    console.error(
        "[EMAIL] Fix the missing or invalid environment variables before testing delivery."
    )
    process.exit(1)
}

const apiKey = readEnv("RESEND_API_KEY")
const client = new Resend(apiKey)

try {
    const domains = await client.domains.list()

    if (domains.error) {
        console.warn(
            `[EMAIL] Domain list unavailable code=${domains.error.name || "unknown"} statusCode=${domains.error.statusCode ?? "none"} reason=${sanitizeDiagnosticText(domains.error.message)}`
        )
    }
    else {
        const list = domains.data?.data || []
        const senderDomain = list.find(
            (domain) => domain.name?.toLowerCase() === status.senderDomain
        )

        if (!list.length) {
            console.warn("[EMAIL] No domains are visible to this Resend API key")
        }

        for (const domain of list) {
            console.info(
                `[EMAIL] Resend domain name=${domain.name} status=${domain.status}`
            )
        }

        if (!senderDomain) {
            console.warn(
                `[EMAIL] Sender domain ${status.senderDomain} was not found in the domains visible to this API key`
            )
        }
        else if (senderDomain.status !== "verified") {
            console.warn(
                `[EMAIL] Sender domain ${status.senderDomain} is not verified (status=${senderDomain.status})`
            )
        }
    }
}
catch (error) {
    console.warn(
        `[EMAIL] Domain verification check failed code=${error?.name || "unknown"} reason=${sanitizeDiagnosticText(error?.message)}`
    )
}

if (sendTo) {
    if (!isValidEmail(sendTo)) {
        console.error("[EMAIL] --send-to must be a valid email address")
        process.exit(1)
    }

    try {
        const messageId = await sendEmailConfigurationTest({
            to: sendTo
        })
        console.info(
            `[EMAIL] Test email accepted by Resend messageId=${messageId}`
        )
        console.info(
            "[EMAIL] Acceptance is not proof of inbox delivery; check the recipient inbox and the Resend dashboard."
        )
    }
    catch (error) {
        console.error(
            `[EMAIL] Test email failed code=${error?.code || error?.name || "unknown"} statusCode=${error?.statusCode ?? "none"} reason=${sanitizeDiagnosticText(error?.safeMessage || error?.message)}`
        )
        process.exit(1)
    }
}
else {
    console.info(
        "[EMAIL] No test email sent. Re-run with --send-to=you@example.com to verify provider acceptance."
    )
}
