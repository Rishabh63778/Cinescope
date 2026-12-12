import test from "node:test"
import assert from "node:assert/strict"
import crypto from "node:crypto"
import {
    PASSWORD_RESET_TTL_MINUTES,
    PASSWORD_RESET_TTL_MS,
    PASSWORD_RESET_TOKEN_BYTES,
    buildPasswordResetUrl,
    generatePasswordResetToken,
    getPasswordResetExpiry,
    hashPasswordResetToken,
    isValidPasswordResetToken
} from "../src/utils/passwordReset.js"
import { buildPasswordResetEmail } from "../src/templates/passwordResetEmail.js"
import { user } from "../src/models/user.models.js"

test("generates 32-byte, unpredictable, lowercase hex tokens", () => {
    const tokens = new Set()

    for (let index = 0; index < 20; index += 1) {
        const token = generatePasswordResetToken()

        assert.match(token, /^[a-f0-9]{64}$/)
        assert.equal(token.length, PASSWORD_RESET_TOKEN_BYTES * 2)
        tokens.add(token)
    }

    assert.equal(tokens.size, 20)
})

test("hashes reset tokens with SHA-256 and never returns the raw value", () => {
    const token = generatePasswordResetToken()
    const digest = hashPasswordResetToken(token)

    assert.match(digest, /^[a-f0-9]{64}$/)
    assert.equal(
        digest,
        crypto.createHash("sha256").update(token).digest("hex")
    )
    assert.notEqual(digest, token)
})

test("reset links expire after exactly 15 minutes", () => {
    const now = Date.UTC(2026, 0, 1, 12, 0, 0)

    assert.equal(PASSWORD_RESET_TTL_MINUTES, 15)
    assert.equal(PASSWORD_RESET_TTL_MS, 15 * 60 * 1000)
    assert.equal(
        getPasswordResetExpiry(now).getTime(),
        now + PASSWORD_RESET_TTL_MS
    )
})

test("accepts only the generated token format", () => {
    const token = generatePasswordResetToken()

    assert.equal(isValidPasswordResetToken(token), true)
    assert.equal(isValidPasswordResetToken(token.toUpperCase()), false)
    assert.equal(isValidPasswordResetToken("a".repeat(63)), false)
    assert.equal(isValidPasswordResetToken("g".repeat(64)), false)
    assert.equal(isValidPasswordResetToken(undefined), false)
    assert.equal(isValidPasswordResetToken(1234), false)
})

test("builds a frontend reset URL and validates configuration", () => {
    const previous = process.env.FRONTEND_URL

    process.env.FRONTEND_URL = "https://cinescope.amrishabh.tech/"

    try {
        const token = generatePasswordResetToken()
        assert.equal(
            buildPasswordResetUrl(token),
            `https://cinescope.amrishabh.tech/reset-password/${token}`
        )
    }
    finally {
        process.env.FRONTEND_URL = `"${process.env.FRONTEND_URL}"`
    }

    try {
        const token = generatePasswordResetToken()
        assert.equal(
            buildPasswordResetUrl(token),
            `https://cinescope.amrishabh.tech/reset-password/${token}`
        )
    }
    finally {
        if (previous === undefined) {
            delete process.env.FRONTEND_URL
        }
        else {
            process.env.FRONTEND_URL = previous
        }
    }
})

test("reset email includes branding, link, expiry and ignore warning", () => {
    const token = generatePasswordResetToken()
    const resetUrl = `https://cinescope.amrishabh.tech/reset-password/${token}`
    const { subject, html, text } = buildPasswordResetEmail({
        resetUrl,
        expiresInMinutes: PASSWORD_RESET_TTL_MINUTES
    })

    assert.equal(subject, "Reset your CineScope password")
    assert.match(html, /CineScope/)
    assert.match(html, /Reset Password/)
    assert.match(html, /15 minutes/)
    assert.match(html, /did not request a password reset/)
    assert.ok(html.includes(resetUrl))

    assert.match(text, /CineScope/)
    assert.ok(text.includes(resetUrl))
    assert.match(text, /expires in 15 minutes/)
    assert.match(text, /safely ignore this email/)
})

test("reset fields are excluded from normal user queries", () => {
    ["resetPasswordTokenHash", "resetPasswordExpires", "passwordChangedAt"].forEach(
        (field) => {
            assert.equal(user.schema.path(field)?.options.select, false)
        }
    )
})
