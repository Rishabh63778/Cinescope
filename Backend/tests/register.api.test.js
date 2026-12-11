import test, { after, before, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { once } from "node:events"
import jwt from "jsonwebtoken"

process.env.CORS_ORIGIN = "http://localhost:5173"
process.env.ACCESS_TOKEN_SECRET = "test-access-token-secret"

const { default: app } = await import("../src/app.js")
const { user } = await import("../src/models/user.models.js")

const REGISTER_ERROR_MESSAGE = "Please enter a valid email address."
const PASSWORD_ERROR_MESSAGE = "Password must be at least 8 characters long."
const EMAIL_TAKEN_MESSAGE = "An account with this email address already exists."

const originalModelMethods = {
    findOne: user.findOne,
    create: user.create,
    findById: user.findById
}

const fakeCreatedUser = {
    _id: "507f1f77bcf86cd799439011",
    fullName: "Test User",
    username: "testuser",
    email: "test@example.com",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z"
}

const fakeLoginUser = {
    ...fakeCreatedUser,
    checkpassword: async (password) => password === "password",
    generateAccessToken: () => "access-token",
    generateRefreshToken: () => "refresh-token",
    save: async () => {}
}

let server
let baseURL
let createCalls
let findOneCalls
let findOneResult

const createQuery = (result) => {
    const query = Promise.resolve(result)
    query.collation = () => Promise.resolve(result)
    return query
}

const register = async (payload) => {
    const response = await fetch(`${baseURL}/users/register`, {
        method: "POST",
        headers: {
            "content-type": "application/json"
        },
        body: JSON.stringify(payload)
    })

    return {
        response,
        body: await response.json()
    }
}

const validPayload = (overrides = {}) => ({
    fullName: "Test User",
    username: "testuser",
    email: "test@example.com",
    password: "password",
    ...overrides
})

before(async () => {
    user.findOne = (filter) => {
        findOneCalls.push(filter)
        return createQuery(findOneResult)
    }

    user.create = async (document) => {
        createCalls.push(document)
        return {
            ...document,
            _id: fakeCreatedUser._id
        }
    }

    user.findById = () => ({
        ...fakeLoginUser,
        select: async () => fakeCreatedUser
    })

    server = app.listen(0)
    await once(server, "listening")
    baseURL = `http://127.0.0.1:${server.address().port}`
})

beforeEach(() => {
    createCalls = []
    findOneCalls = []
    findOneResult = null
})

after(async () => {
    server.closeAllConnections?.()
    await new Promise((resolve) => server.close(resolve))

    user.findOne = originalModelMethods.findOne
    user.create = originalModelMethods.create
    user.findById = originalModelMethods.findById
})

test("rejects the listed malformed emails with a 400 response", async () => {
    const invalidEmails = [
        "abc",
        "abc@",
        "abc@gmail",
        "@gmail.com",
        "abc@gmail..com"
    ]

    for (const email of invalidEmails) {
        const { response, body } = await register(validPayload({ email }))

        assert.equal(response.status, 400)
        assert.equal(body.message, REGISTER_ERROR_MESSAGE)
        assert.deepEqual(body.errors, [{
            field: "email",
            message: REGISTER_ERROR_MESSAGE
        }])
    }

    assert.equal(createCalls.length, 0)
})

test("rejects a missing email", async () => {
    const payload = validPayload()
    delete payload.email

    const { response, body } = await register(payload)

    assert.equal(response.status, 400)
    assert.equal(body.message, REGISTER_ERROR_MESSAGE)
    assert.equal(createCalls.length, 0)
})

test("rejects a missing password", async () => {
    const payload = validPayload()
    delete payload.password

    const { response, body } = await register(payload)

    assert.equal(response.status, 400)
    assert.equal(body.message, PASSWORD_ERROR_MESSAGE)
    assert.equal(createCalls.length, 0)
})

test("rejects a password shorter than 8 characters", async () => {
    const { response, body } = await register(validPayload({
        password: "1234567"
    }))

    assert.equal(response.status, 400)
    assert.equal(body.message, PASSWORD_ERROR_MESSAGE)
    assert.deepEqual(body.errors, [{
        field: "password",
        message: PASSWORD_ERROR_MESSAGE
    }])
    assert.equal(createCalls.length, 0)
})

test("accepts a valid email with an 8-character password", async () => {
    const { response, body } = await register(validPayload({
        password: "12345678"
    }))

    assert.equal(response.status, 201)
    assert.equal(body.success, true)
    assert.equal(createCalls.length, 1)
    assert.equal(createCalls[0].password, "12345678")
})

test("accepts a valid email with a longer password", async () => {
    const password = "correct horse battery staple"

    const { response } = await register(validPayload({ password }))

    assert.equal(response.status, 201)
    assert.equal(createCalls.length, 1)
    assert.equal(createCalls[0].password, password)
})

test("normalizes a padded, uppercase email before checking and saving", async () => {
    const { response } = await register(validPayload({
        email: "  CineFan@Example.COM  "
    }))

    assert.equal(response.status, 201)
    assert.equal(createCalls.length, 1)
    assert.equal(createCalls[0].email, "cinefan@example.com")
    assert.deepEqual(
        findOneCalls.find((filter) => filter.email),
        { email: "cinefan@example.com" }
    )
})

test("preserves intentional whitespace in passwords", async () => {
    const password = "  123456  "

    const { response } = await register(validPayload({ password }))

    assert.equal(response.status, 201)
    assert.equal(createCalls.length, 1)
    assert.equal(createCalls[0].password, password)
})

test("rejects a duplicate email with a 409 response without creating a user", async () => {
    findOneResult = { _id: "existing-user" }

    const { response, body } = await register(validPayload({
        email: "  Existing@Example.com  "
    }))

    assert.equal(response.status, 409)
    assert.equal(body.message, EMAIL_TAKEN_MESSAGE)
    assert.deepEqual(body.errors, [{
        field: "email",
        message: EMAIL_TAKEN_MESSAGE
    }])
    assert.equal(createCalls.length, 0)
})

test("login accepts a padded, uppercase email for a lowercase account", async () => {
    findOneResult = fakeLoginUser

    const response = await fetch(`${baseURL}/users/login`, {
        method: "POST",
        headers: {
            "content-type": "application/json"
        },
        body: JSON.stringify({
            email: "  Test@Example.COM  ",
            password: "password"
        })
    })

    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.success, true)
    assert.deepEqual(
        findOneCalls.find((filter) => filter.email),
        { email: "test@example.com" }
    )

    const cookies = response.headers.getSetCookie()
    assert.ok(cookies.some((cookie) => cookie.startsWith("AccessToken=")))
    assert.ok(cookies.some((cookie) => cookie.startsWith("RefreshToken=")))
    assert.ok(cookies.every((cookie) => cookie.includes("HttpOnly")))
})

test("an access-token cookie still restores the current session", async () => {
    const token = jwt.sign(
        {
            _id: fakeCreatedUser._id,
            email: fakeCreatedUser.email,
            username: fakeCreatedUser.username
        },
        process.env.ACCESS_TOKEN_SECRET,
        { expiresIn: "1h" }
    )

    const response = await fetch(`${baseURL}/api/auth/me`, {
        headers: {
            cookie: `AccessToken=${token}`
        }
    })

    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.success, true)
    assert.equal(body.data.email, fakeCreatedUser.email)
})

test("returns all field errors for a completely invalid direct API request", async () => {
    const { response, body } = await register({
        email: "abc",
        password: "short"
    })

    assert.equal(response.status, 400)
    assert.deepEqual(
        body.errors.map((error) => error.field),
        ["fullName", "username", "email", "password"]
    )
    assert.equal(createCalls.length, 0)
})
