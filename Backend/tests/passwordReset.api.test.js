import test, { after, before, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { once } from "node:events"
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"

process.env.CORS_ORIGIN = "http://localhost:5173"
process.env.ACCESS_TOKEN_SECRET = "test-access-token-secret"
process.env.REFRESH_TOKEN_SECRET = "test-refresh-token-secret"
process.env.ACCESS_TOKEN_EXPIRY = "1h"
process.env.REFRESH_TOKEN_EXPIRY = "10d"
process.env.FRONTEND_URL = "https://cinescope.test"
delete process.env.RESEND_API_KEY
delete process.env.EMAIL_FROM

const { default: app } = await import("../src/app.js")
const { user } = await import("../src/models/user.models.js")
const {
    FORGOT_PASSWORD_GENERIC_MESSAGE,
    RESET_PASSWORD_SUCCESS_MESSAGE,
    RESET_TOKEN_INVALID_MESSAGE,
    hashPasswordResetToken
} = await import("../src/utils/passwordReset.js")

const fakeUser = {
    _id: "507f1f77bcf86cd799439011",
    fullName: "Test User",
    username: "testuser",
    email: "test@example.com",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z"
}

const originalMethods = {
    findOne: user.findOne,
    findById: user.findById,
    findByIdAndUpdate: user.findByIdAndUpdate,
    findOneAndUpdate: user.findOneAndUpdate,
    updateOne: user.updateOne
}

const createQuery = (result) => {
    const promise = Promise.resolve(result)

    const query = {
        collation: () => query,
        select: () => query,
        then: (onFulfilled, onRejected) => promise.then(onFulfilled, onRejected),
        catch: (onRejected) => promise.catch(onRejected)
    }

    return query
}

let server
let baseURL
let findOneCalls
let findByIdAndUpdateCalls
let findOneAndUpdateCalls
let updateOneCalls
let findOneHandler
let findByIdResult
let findOneAndUpdateResult

const request = async (path, options = {}) => {
    const response = await fetch(`${baseURL}${path}`, options)

    return {
        response,
        body: await response.json()
    }
}

const postJson = (path, payload, headers = {}) => request(path, {
    method: "POST",
    headers: {
        "content-type": "application/json",
        ...headers
    },
    body: JSON.stringify(payload)
})

before(async () => {
    user.findOne = (filter) => {
        findOneCalls.push(filter)
        return createQuery(findOneHandler(filter))
    }

    user.findById = () => createQuery(findByIdResult)

    user.findByIdAndUpdate = (...args) => {
        findByIdAndUpdateCalls.push(args)
        return Promise.resolve(fakeUser)
    }

    user.updateOne = (...args) => {
        updateOneCalls.push(args)
        return Promise.resolve({ acknowledged: true })
    }

    user.findOneAndUpdate = (...args) => {
        findOneAndUpdateCalls.push(args)
        return createQuery(findOneAndUpdateResult)
    }

    server = app.listen(0)
    await once(server, "listening")
    baseURL = `http://127.0.0.1:${server.address().port}`
})

beforeEach(() => {
    findOneCalls = []
    findByIdAndUpdateCalls = []
    findOneAndUpdateCalls = []
    updateOneCalls = []
    findByIdResult = null
    findOneAndUpdateResult = null
    findOneHandler = () => null
})

after(async () => {
    server.closeAllConnections?.()
    await new Promise((resolve) => server.close(resolve))

    user.findOne = originalMethods.findOne
    user.findById = originalMethods.findById
    user.findByIdAndUpdate = originalMethods.findByIdAndUpdate
    user.findOneAndUpdate = originalMethods.findOneAndUpdate
    user.updateOne = originalMethods.updateOne
})

test("invalid email is rejected before any account lookup", async () => {
    const { response, body } = await postJson("/users/forgot-password", {
        email: "not-an-email"
    })

    assert.equal(response.status, 400)
    assert.equal(body.message, "Please enter a valid email address.")
    assert.deepEqual(body.errors, [{
        field: "email",
        message: "Please enter a valid email address."
    }])
    assert.equal(findOneCalls.length, 0)
})

test("registered and unregistered emails receive identical generic responses", async () => {
    findOneHandler = (filter) => (
        filter.email === "test@example.com" ? fakeUser : null
    )

    const registered = await postJson("/users/forgot-password", {
        email: "  Test@Example.COM  "
    })

    const unregistered = await postJson("/users/forgot-password", {
        email: "nobody@example.com"
    })

    assert.equal(registered.response.status, 200)
    assert.equal(unregistered.response.status, 200)
    assert.ok(registered.response.headers.get("x-request-id"))
    assert.deepEqual(registered.body, unregistered.body)
    assert.equal(registered.body.message, FORGOT_PASSWORD_GENERIC_MESSAGE)
    assert.deepEqual(registered.body.data, {})
    assert.doesNotMatch(JSON.stringify(registered.body), /reset-password\//)
    assert.equal(findOneCalls[0].email, "test@example.com")
})

test("stores only a SHA-256 token hash with a 15-minute expiry", async () => {
    findOneHandler = (filter) => (
        filter.email === "test@example.com" ? fakeUser : null
    )

    const startedAt = Date.now()
    const { response } = await postJson("/users/forgot-password", {
        email: "test@example.com"
    })

    assert.equal(response.status, 200)
    assert.equal(findByIdAndUpdateCalls.length, 1)

    const [userId, update] = findByIdAndUpdateCalls[0]
    const tokenHash = update.$set.resetPasswordTokenHash
    const expiresAt = update.$set.resetPasswordExpires

    assert.equal(userId, fakeUser._id)
    assert.match(tokenHash, /^[a-f0-9]{64}$/)
    assert.ok(expiresAt instanceof Date)
    assert.ok(expiresAt.getTime() >= startedAt + 14 * 60 * 1000)
    assert.ok(expiresAt.getTime() <= Date.now() + 16 * 60 * 1000)
})

test("failed delivery clears only the token written by that request", async () => {
    findOneHandler = (filter) => (
        filter.email === "test@example.com" ? fakeUser : null
    )

    const { response } = await postJson("/users/forgot-password", {
        email: "test@example.com"
    })

    assert.equal(response.status, 200)
    assert.equal(updateOneCalls.length, 1)

    const [filter, update] = updateOneCalls[0]
    const storedHash = findByIdAndUpdateCalls[0][1].$set.resetPasswordTokenHash

    assert.equal(filter._id, fakeUser._id)
    assert.equal(filter.resetPasswordTokenHash, storedHash)
    assert.equal(update.$unset.resetPasswordTokenHash, 1)
    assert.equal(update.$unset.resetPasswordExpires, 1)
})

test("valid reset link status is reported without user data", async () => {
    const rawToken = "a".repeat(64)
    const tokenHash = hashPasswordResetToken(rawToken)

    findOneHandler = (filter) => (
        filter.resetPasswordTokenHash === tokenHash ? { _id: fakeUser._id } : null
    )

    const valid = await request(`/users/reset-password/${rawToken}`)

    assert.equal(valid.response.status, 200)
    assert.deepEqual(valid.body.data, { valid: true })
    assert.doesNotMatch(JSON.stringify(valid.body), /test@example\.com/)

    findOneHandler = () => null

    const invalid = await request(`/users/reset-password/${rawToken}`)

    assert.equal(invalid.response.status, 400)
    assert.equal(invalid.body.message, RESET_TOKEN_INVALID_MESSAGE)
})

test("reset password rejects short passwords and malformed tokens", async () => {
    const rawToken = "b".repeat(64)

    const shortPassword = await postJson(
        `/users/reset-password/${rawToken}`,
        { password: "1234567" }
    )

    assert.equal(shortPassword.response.status, 400)
    assert.equal(
        shortPassword.body.errors[0].field,
        "password"
    )

    const badToken = await postJson(
        "/users/reset-password/not-a-real-token",
        { password: "newpassword123" }
    )

    assert.equal(badToken.response.status, 400)
    assert.equal(badToken.body.message, RESET_TOKEN_INVALID_MESSAGE)
    assert.equal(findOneCalls.length, 0)
})

test("valid token updates the bcrypt password and revokes refresh state", async () => {
    const rawToken = "c".repeat(64)
    const tokenHash = hashPasswordResetToken(rawToken)

    findOneHandler = (filter) => (
        filter.resetPasswordTokenHash === tokenHash ? { _id: fakeUser._id } : null
    )
    findOneAndUpdateResult = { _id: fakeUser._id }

    const { response, body } = await postJson(
        `/users/reset-password/${rawToken}`,
        { password: "brand-new-password" }
    )

    assert.equal(response.status, 200)
    assert.equal(body.message, RESET_PASSWORD_SUCCESS_MESSAGE)
    assert.deepEqual(body.data, {})
    assert.equal(findOneAndUpdateCalls.length, 1)

    const [filter, update] = findOneAndUpdateCalls[0]

    assert.equal(filter.resetPasswordTokenHash, tokenHash)
    assert.ok(filter.resetPasswordExpires.$gt instanceof Date)
    assert.ok(update.$set.passwordChangedAt instanceof Date)
    assert.equal(
        await bcrypt.compare("brand-new-password", update.$set.password),
        true
    )
    assert.equal(update.$unset.resetPasswordTokenHash, 1)
    assert.equal(update.$unset.resetPasswordExpires, 1)
    assert.equal(update.$unset.RefreshToken, 1)

    const cookies = response.headers.getSetCookie()
    assert.ok(cookies.some((cookie) => cookie.startsWith("AccessToken=")))
    assert.ok(cookies.some((cookie) => cookie.startsWith("RefreshToken=")))
    assert.ok(cookies.every((cookie) => /Expires=Thu, 01 Jan 1970/.test(cookie)))
    assert.doesNotMatch(JSON.stringify(body), /brand-new-password/)
})

test("expired or already-used tokens are rejected", async () => {
    const rawToken = "d".repeat(64)
    let tokenAvailable = false

    findOneHandler = () => (tokenAvailable ? { _id: fakeUser._id } : null)

    const expired = await postJson(
        `/users/reset-password/${rawToken}`,
        { password: "newpassword123" }
    )

    assert.equal(expired.response.status, 400)
    assert.equal(expired.body.message, RESET_TOKEN_INVALID_MESSAGE)
    assert.equal(findOneAndUpdateCalls.length, 0)

    tokenAvailable = true
    findOneAndUpdateResult = { _id: fakeUser._id }

    const firstUse = await postJson(
        `/users/reset-password/${rawToken}`,
        { password: "newpassword123" }
    )

    assert.equal(firstUse.response.status, 200)

    tokenAvailable = false

    const reused = await postJson(
        `/users/reset-password/${rawToken}`,
        { password: "anotherpassword" }
    )

    assert.equal(reused.response.status, 400)
    assert.equal(reused.body.message, RESET_TOKEN_INVALID_MESSAGE)
})

test("access tokens issued before a password reset are rejected", async () => {
    const passwordChangedAt = new Date(Date.now() - 60 * 60 * 1000)

    findByIdResult = {
        ...fakeUser,
        passwordChangedAt
    }

    const oldToken = jwt.sign(
        {
            _id: fakeUser._id,
            email: fakeUser.email,
            username: fakeUser.username,
            iat: Math.floor(passwordChangedAt.getTime() / 1000) - 60
        },
        process.env.ACCESS_TOKEN_SECRET,
        {
            expiresIn: "1h",
            noTimestamp: true
        }
    )

    const stale = await request("/api/auth/me", {
        headers: { cookie: `AccessToken=${oldToken}` }
    })

    assert.equal(stale.response.status, 401)

    const currentToken = jwt.sign(
        {
            _id: fakeUser._id,
            email: fakeUser.email,
            username: fakeUser.username
        },
        process.env.ACCESS_TOKEN_SECRET,
        { expiresIn: "1h" }
    )

    const current = await request("/api/auth/me", {
        headers: { cookie: `AccessToken=${currentToken}` }
    })

    assert.equal(current.response.status, 200)
    assert.equal(current.body.data.email, fakeUser.email)
})

test("refresh tokens issued before a password reset are rejected", async () => {
    const passwordChangedAt = new Date(Date.now() - 60 * 60 * 1000)
    const oldRefreshToken = jwt.sign(
        {
            _id: fakeUser._id,
            iat: Math.floor(passwordChangedAt.getTime() / 1000) - 60
        },
        process.env.REFRESH_TOKEN_SECRET,
        {
            expiresIn: "10d",
            noTimestamp: true
        }
    )

    findByIdResult = {
        ...fakeUser,
        RefreshToken: oldRefreshToken,
        passwordChangedAt
    }

    const { response, body } = await postJson(
        "/users/refresh",
        {},
        { cookie: `RefreshToken=${oldRefreshToken}` }
    )

    assert.equal(response.status, 401)
    assert.match(body.message, /expired or used/)

    const cookies = response.headers.getSetCookie()
    assert.ok(cookies.some((cookie) => cookie.startsWith("AccessToken=")))
    assert.ok(cookies.some((cookie) => cookie.startsWith("RefreshToken=")))
})

test("normal refresh-token rotation still works for existing sessions", async () => {
    const refreshToken = jwt.sign(
        { _id: fakeUser._id },
        process.env.REFRESH_TOKEN_SECRET,
        { expiresIn: "10d" }
    )

    findByIdResult = {
        ...fakeUser,
        RefreshToken: refreshToken,
        generateAccessToken: () => "rotated-access-token",
        generateRefreshToken: () => "rotated-refresh-token"
    }
    findOneAndUpdateResult = { _id: fakeUser._id }

    const { response, body } = await postJson(
        "/users/refresh",
        {},
        { cookie: `RefreshToken=${refreshToken}` }
    )

    assert.equal(response.status, 200)
    assert.equal(body.success, true)
    assert.equal(findOneAndUpdateCalls.length, 1)

    const [filter, update] = findOneAndUpdateCalls[0]

    assert.equal(filter.RefreshToken, refreshToken)
    assert.equal(filter.passwordChangedAt, null)
    assert.equal(update.$set.RefreshToken, "rotated-refresh-token")

    const cookies = response.headers.getSetCookie()
    assert.ok(cookies.some((cookie) => cookie.startsWith("AccessToken=rotated-access-token")))
    assert.ok(cookies.some((cookie) => cookie.startsWith("RefreshToken=rotated-refresh-token")))
})

test("forgot-password requests are rate limited per email and IP", async () => {
    const email = "rate-limit@example.com"
    const statuses = []

    for (let index = 0; index < 6; index += 1) {
        const { response } = await postJson("/users/forgot-password", { email })
        statuses.push(response.status)
    }

    assert.deepEqual(statuses.slice(0, 5), [200, 200, 200, 200, 200])
    assert.equal(statuses[5], 429)
})
