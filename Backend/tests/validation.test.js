import test from "node:test"
import assert from "node:assert/strict"
import {
    EMAIL_ERROR_MESSAGE,
    PASSWORD_ERROR_MESSAGE,
    getRegistrationFieldErrors,
    isValidEmail,
    normalizeEmail
} from "../src/utils/validation.js"
import { user } from "../src/models/user.models.js"

test("normalizeEmail trims whitespace and lowercases the address", () => {
    assert.equal(normalizeEmail("  CineFan@Example.COM  "), "cinefan@example.com")
    assert.equal(normalizeEmail(""), "")
    assert.equal(normalizeEmail(null), "")
    assert.equal(normalizeEmail(42), "")
})

test("accepts legitimate email addresses", () => {
    const validEmails = [
        "cinefan@example.com",
        "user.name+tag@example.co.uk",
        "first.last@subdomain.example.org",
        "a@b.co",
        "USER@EXAMPLE.COM",
        "  user@example.com  "
    ]

    validEmails.forEach((email) => {
        assert.equal(isValidEmail(email), true, `expected ${email} to be valid`)
    })
})

test("rejects malformed email addresses", () => {
    const invalidEmails = [
        "abc",
        "abc@",
        "abc@gmail",
        "@gmail.com",
        "abc@gmail..com",
        "abc@.gmail.com",
        "abc@gmail.com.",
        "abc..def@example.com",
        ".abc@example.com",
        "abc.@example.com",
        "abc def@example.com",
        "abc@example .com",
        "abc@-example.com",
        "abc@example-.com",
        "abc@exam_ple.com",
        "abc@@example.com"
    ]

    invalidEmails.forEach((email) => {
        assert.equal(isValidEmail(email), false, `expected ${email} to be rejected`)
    })
})

test("rejects overlong email addresses", () => {
    const localPart = "a".repeat(65)
    assert.equal(isValidEmail(`${localPart}@example.com`), false)

    const longAddress = `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(63)}.com`
    assert.equal(isValidEmail(longAddress), false)
})

test("enforces the password length without trimming passwords", () => {
    assert.equal(getRegistrationFieldErrors({
        fullName: "Test User",
        username: "testuser",
        email: "test@example.com",
        password: "1234567"
    }).password, PASSWORD_ERROR_MESSAGE)

    assert.equal(getRegistrationFieldErrors({
        fullName: "Test User",
        username: "testuser",
        email: "test@example.com",
        password: "12345678"
    }).password, undefined)

    // Eight characters plus intentional surrounding whitespace must pass.
    assert.equal(getRegistrationFieldErrors({
        fullName: "Test User",
        username: "testuser",
        email: "test@example.com",
        password: "  123456  "
    }).password, undefined)

    assert.equal(getRegistrationFieldErrors({
        fullName: "Test User",
        username: "testuser",
        email: "test@example.com",
        password: undefined
    }).password, PASSWORD_ERROR_MESSAGE)
})

test("returns field-specific registration errors", () => {
    const errors = getRegistrationFieldErrors({
        fullName: " ",
        username: "",
        email: "abc",
        password: "short"
    })

    assert.deepEqual(errors, {
        fullName: "Please enter your full name.",
        username: "Please choose a username.",
        email: EMAIL_ERROR_MESSAGE,
        password: PASSWORD_ERROR_MESSAGE
    })
})

test("the user model also enforces normalization and password length", async () => {
    const validUser = new user({
        fullName: "Test User",
        username: "testuser",
        email: "  Test@Example.COM  ",
        password: "12345678"
    })

    await validUser.validate()
    assert.equal(validUser.email, "test@example.com")

    const invalidUser = new user({
        fullName: "Test User",
        username: "testuser",
        email: "test@example.com",
        password: "1234567"
    })

    await assert.rejects(
        invalidUser.validate(),
        (error) => error.errors?.password?.message === PASSWORD_ERROR_MESSAGE
    )
})
