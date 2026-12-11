import test from "node:test"
import assert from "node:assert/strict"
import {
    EMAIL_ERROR_MESSAGE,
    PASSWORD_ERROR_MESSAGE,
    PASSWORDS_MISMATCH_MESSAGE,
    getRegistrationFieldErrors,
    getUpdatedFieldErrors,
    isValidEmail,
    normalizeEmail
} from "../src/utils/validation.js"

const validForm = (overrides = {}) => ({
    fullName: "Test User",
    username: "testuser",
    email: "test@example.com",
    password: "password",
    confirmPassword: "password",
    ...overrides
})

test("normalizes email input for submission", () => {
    assert.equal(normalizeEmail("  CineFan@Example.COM  "), "cinefan@example.com")
})

test("accepts legitimate email addresses and rejects the required invalid cases", () => {
    const validEmails = [
        "cinefan@example.com",
        "user.name+tag@example.co.uk",
        "first.last@subdomain.example.org"
    ]
    const invalidEmails = [
        "abc",
        "abc@",
        "abc@gmail",
        "@gmail.com",
        "abc@gmail..com"
    ]

    validEmails.forEach((email) => {
        assert.equal(isValidEmail(email), true, `expected ${email} to be valid`)
    })

    invalidEmails.forEach((email) => {
        assert.equal(isValidEmail(email), false, `expected ${email} to be rejected`)
    })
})

test("returns field errors for invalid registration values", () => {
    const errors = getRegistrationFieldErrors(validForm({
        email: "abc",
        password: "1234567",
        confirmPassword: "1234567"
    }))

    assert.equal(errors.email, EMAIL_ERROR_MESSAGE)
    assert.equal(errors.password, PASSWORD_ERROR_MESSAGE)
    assert.equal(errors.confirmPassword, undefined)
})

test("accepts 8-character and longer passwords", () => {
    assert.deepEqual(
        getRegistrationFieldErrors(validForm({ password: "12345678", confirmPassword: "12345678" })),
        {}
    )

    assert.deepEqual(
        getRegistrationFieldErrors(validForm({
            password: "  long password  ",
            confirmPassword: "  long password  "
        })),
        {}
    )
})

test("reports missing and mismatched password confirmation", () => {
    assert.equal(
        getRegistrationFieldErrors(validForm({ confirmPassword: "" })).confirmPassword,
        "Please confirm your password."
    )

    assert.equal(
        getRegistrationFieldErrors(validForm({ confirmPassword: "different" })).confirmPassword,
        PASSWORDS_MISMATCH_MESSAGE
    )
})

test("clears each visible error once its field is corrected", () => {
    const invalidForm = validForm({
        email: "abc",
        password: "1234567",
        confirmPassword: "1234567"
    })

    const initialErrors = getRegistrationFieldErrors(invalidForm)
    assert.equal(initialErrors.email, EMAIL_ERROR_MESSAGE)
    assert.equal(initialErrors.password, PASSWORD_ERROR_MESSAGE)

    const emailCorrected = getUpdatedFieldErrors(initialErrors, {
        ...invalidForm,
        email: "test@example.com"
    })

    assert.equal(emailCorrected.email, undefined)
    assert.equal(emailCorrected.password, PASSWORD_ERROR_MESSAGE)

    const allCorrected = getUpdatedFieldErrors(emailCorrected, {
        ...invalidForm,
        email: "test@example.com",
        password: "12345678",
        confirmPassword: "12345678"
    })

    assert.deepEqual(allCorrected, {})
})
