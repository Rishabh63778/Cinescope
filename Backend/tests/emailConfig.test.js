import test, { afterEach, beforeEach } from "node:test"
import assert from "node:assert/strict"
import {
    getEmailConfigurationStatus,
    parseEmailFrom,
    sanitizeDiagnosticText
} from "../src/utils/emailConfig.js"
import { readEnv } from "../src/utils/env.js"
import {
    EmailConfigurationError,
    sendPasswordResetEmail
} from "../src/services/email.service.js"

const TRACKED_ENV = [
    "RESEND_API_KEY",
    "EMAIL_FROM",
    "FRONTEND_URL",
    "NODE_ENV"
]

let previousEnv

beforeEach(() => {
    previousEnv = Object.fromEntries(
        TRACKED_ENV.map((name) => [name, process.env[name]])
    )

    process.env.RESEND_API_KEY = "re_test_key"
    process.env.EMAIL_FROM = "CineScope <no-reply@cinescope.amrishabh.tech>"
    process.env.FRONTEND_URL = "https://cinescope.amrishabh.tech"
    delete process.env.NODE_ENV
})

afterEach(() => {
    for (const name of TRACKED_ENV) {
        if (previousEnv[name] === undefined) {
            delete process.env[name]
        }
        else {
            process.env[name] = previousEnv[name]
        }
    }
})

test("reads environment values and strips matching wrapping quotes", () => {
    process.env.TEST_QUOTED_VALUE = '"re_quoted_key"'

    try {
        assert.equal(readEnv("TEST_QUOTED_VALUE"), "re_quoted_key")
    }
    finally {
        delete process.env.TEST_QUOTED_VALUE
    }
})

test("parses supported EMAIL_FROM formats", () => {
    const named = parseEmailFrom("CineScope <no-reply@cinescope.amrishabh.tech>")
    const quoted = parseEmailFrom('"CineScope" <no-reply@cinescope.amrishabh.tech>')
    const plain = parseEmailFrom("no-reply@cinescope.amrishabh.tech")

    assert.equal(named.valid, true)
    assert.equal(named.from, "CineScope <no-reply@cinescope.amrishabh.tech>")
    assert.equal(named.domain, "cinescope.amrishabh.tech")
    assert.equal(quoted.valid, true)
    assert.equal(quoted.from, "CineScope <no-reply@cinescope.amrishabh.tech>")
    assert.equal(plain.valid, true)
    assert.equal(plain.from, "no-reply@cinescope.amrishabh.tech")
})

test("rejects invalid and placeholder sender addresses", () => {
    assert.equal(parseEmailFrom("").valid, false)
    assert.equal(parseEmailFrom("not-an-email").valid, false)
    assert.equal(
        parseEmailFrom("CineScope <no-reply@your-verified-domain.com>").valid,
        false
    )
})

test("reports missing and invalid email configuration", () => {
    delete process.env.RESEND_API_KEY
    delete process.env.EMAIL_FROM
    delete process.env.FRONTEND_URL

    const status = getEmailConfigurationStatus()

    assert.equal(status.configured, false)
    assert.match(status.issues.join(" "), /RESEND_API_KEY is missing/)
    assert.match(status.issues.join(" "), /EMAIL_FROM is missing/)
    assert.match(status.issues.join(" "), /FRONTEND_URL is missing/)
})

test("reports ready configuration and a verified-looking sender domain", () => {
    const status = getEmailConfigurationStatus()

    assert.equal(status.configured, true)
    assert.equal(status.senderDomain, "cinescope.amrishabh.tech")
    assert.equal(status.frontendOrigin, "https://cinescope.amrishabh.tech")
})

test("warns about the Resend test sender and localhost frontend in production", () => {
    process.env.EMAIL_FROM = "CineScope <onboarding@resend.dev>"
    process.env.FRONTEND_URL = "http://localhost:5173"
    process.env.NODE_ENV = "production"

    const status = getEmailConfigurationStatus()

    assert.equal(status.configured, true)
    assert.match(status.warnings.join(" "), /onboarding@resend.dev/)
    assert.match(status.warnings.join(" "), /localhost/)
})

test("redacts recipient addresses, URLs and raw reset tokens from diagnostics", () => {
    const token = "a".repeat(64)
    const sanitized = sanitizeDiagnosticText(
        `Could not send to user@example.com via https://example.com/reset-password/${token}`
    )
    const tokenOnly = sanitizeDiagnosticText(`token=${token}`)
    const keyOnly = sanitizeDiagnosticText("key=re_abcdefghijklmnopqrstuvwxyz")

    assert.doesNotMatch(sanitized, /user@example\.com/)
    assert.doesNotMatch(sanitized, new RegExp(token))
    assert.doesNotMatch(sanitized, /https:\/\//)
    assert.match(sanitized, /redacted-email/)
    assert.match(sanitized, /redacted-url/)
    assert.doesNotMatch(tokenOnly, new RegExp(token))
    assert.match(tokenOnly, /redacted-token/)
    assert.doesNotMatch(keyOnly, /re_abcdefghijklmnopqrstuvwxyz/)
    assert.match(keyOnly, /redacted-api-key/)
})

test("email sending fails with actionable configuration issues before calling Resend", async () => {
    delete process.env.RESEND_API_KEY
    delete process.env.EMAIL_FROM

    await assert.rejects(
        () => sendPasswordResetEmail({
            to: "user@example.com",
            resetUrl: "https://cinescope.amrishabh.tech/reset-password/test"
        }),
        (error) => {
            assert.ok(error instanceof EmailConfigurationError)
            assert.match(error.issues.join(" "), /RESEND_API_KEY is missing/)
            assert.match(error.issues.join(" "), /EMAIL_FROM is missing/)
            return true
        }
    )
})
