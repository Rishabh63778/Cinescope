export const PASSWORD_MIN_LENGTH = 8

export const FULL_NAME_ERROR_MESSAGE = "Please enter your full name."
export const USERNAME_ERROR_MESSAGE = "Please choose a username."
export const EMAIL_ERROR_MESSAGE = "Please enter a valid email address."
export const PASSWORD_ERROR_MESSAGE = "Password must be at least 8 characters long."
export const CONFIRM_PASSWORD_ERROR_MESSAGE = "Please confirm your password."
export const PASSWORDS_MISMATCH_MESSAGE = "Passwords do not match."

export const FORGOT_PASSWORD_SUCCESS_MESSAGE =
    "If an account with that email exists, a password reset link has been sent."
export const PASSWORD_RESET_TOKEN_PATTERN = /^[a-f0-9]{64}$/
export const PASSWORD_RESET_TOKEN_INVALID_MESSAGE =
    "This password reset link is invalid or has expired. Please request a new password reset link."
export const PASSWORD_RESET_SUCCESS_MESSAGE =
    "Your password has been reset successfully. Please sign in with your new password."

const EMAIL_MAX_LENGTH = 254
const EMAIL_LOCAL_PART_MAX_LENGTH = 64

// Keep this in sync with Backend/src/utils/validation.js. Both tiers must
// agree on which addresses are acceptable so the client never submits a
// value the server will reject for its format.
const EMAIL_PATTERN =
    /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/

export const normalizeEmail = (email) => (
    typeof email === "string" ? email.trim().toLowerCase() : ""
)

export const isValidEmail = (email) => {
    if (typeof email !== "string") {
        return false
    }

    const normalized = normalizeEmail(email)

    if (!normalized || normalized.length > EMAIL_MAX_LENGTH) {
        return false
    }

    const atIndex = normalized.lastIndexOf("@")

    if (atIndex < 1 || atIndex > EMAIL_LOCAL_PART_MAX_LENGTH) {
        return false
    }

    return EMAIL_PATTERN.test(normalized)
}

export const getRegistrationFieldErrors = ({
    fullName,
    username,
    email,
    password,
    confirmPassword
} = {}) => {
    const errors = {}

    if (typeof fullName !== "string" || !fullName.trim()) {
        errors.fullName = FULL_NAME_ERROR_MESSAGE
    }

    if (typeof username !== "string" || !username.trim()) {
        errors.username = USERNAME_ERROR_MESSAGE
    }

    if (!isValidEmail(email)) {
        errors.email = EMAIL_ERROR_MESSAGE
    }

    // Whitespace is intentionally not trimmed from passwords.
    if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) {
        errors.password = PASSWORD_ERROR_MESSAGE
    }

    if (typeof confirmPassword !== "string" || !confirmPassword) {
        errors.confirmPassword = CONFIRM_PASSWORD_ERROR_MESSAGE
    }
    else if (password !== confirmPassword) {
        errors.confirmPassword = PASSWORDS_MISMATCH_MESSAGE
    }

    return errors
}

export const isValidPasswordResetToken = (token) => (
    typeof token === "string" && PASSWORD_RESET_TOKEN_PATTERN.test(token)
)

export const getPasswordResetFieldErrors = ({
    password,
    confirmPassword
} = {}) => {
    const errors = {}

    // Whitespace is intentionally not trimmed from passwords.
    if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) {
        errors.password = PASSWORD_ERROR_MESSAGE
    }

    if (typeof confirmPassword !== "string" || !confirmPassword) {
        errors.confirmPassword = CONFIRM_PASSWORD_ERROR_MESSAGE
    }
    else if (password !== confirmPassword) {
        errors.confirmPassword = PASSWORDS_MISMATCH_MESSAGE
    }

    return errors
}

// Re-validate only the fields that are already showing an error so feedback
// stays focused and each message disappears as soon as it is corrected.
const getUpdatedErrors = (currentErrors, nextErrors) => {
    const errorFields = Object.keys(currentErrors)

    if (!errorFields.length) {
        return currentErrors
    }

    const updatedErrors = { ...currentErrors }

    errorFields.forEach((field) => {
        if (nextErrors[field]) {
            updatedErrors[field] = nextErrors[field]
        }
        else {
            delete updatedErrors[field]
        }
    })

    return updatedErrors
}

export const getUpdatedFieldErrors = (currentErrors, formData) => (
    getUpdatedErrors(currentErrors, getRegistrationFieldErrors(formData))
)

export const getUpdatedPasswordResetFieldErrors = (currentErrors, formData) => (
    getUpdatedErrors(currentErrors, getPasswordResetFieldErrors(formData))
)
