export const PASSWORD_MIN_LENGTH = 8

export const FULL_NAME_ERROR_MESSAGE = "Please enter your full name."
export const USERNAME_ERROR_MESSAGE = "Please choose a username."
export const EMAIL_ERROR_MESSAGE = "Please enter a valid email address."
export const PASSWORD_ERROR_MESSAGE = "Password must be at least 8 characters long."
export const EMAIL_TAKEN_MESSAGE = "An account with this email address already exists."
export const USERNAME_TAKEN_MESSAGE = "This username is already taken."

const EMAIL_MAX_LENGTH = 254
const EMAIL_LOCAL_PART_MAX_LENGTH = 64

// HTML5-compatible dot-atom addresses. Domain labels must be non-empty and
// start/end with an alphanumeric character, and at least one dot is required
// so addresses such as "abc@gmail" are rejected. This accepts common valid
// forms including plus tags, subdomains and multi-label domains.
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
    password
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

    // Passwords are never trimmed: leading/trailing whitespace is part of the
    // secret and must be preserved exactly as submitted.
    if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) {
        errors.password = PASSWORD_ERROR_MESSAGE
    }

    return errors
}
