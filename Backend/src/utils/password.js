import bcrypt from "bcrypt"

// Keep this in one place so password changes made through the model's save
// hook and the reset flow always use the same bcrypt cost.
export const PASSWORD_SALT_ROUNDS = 10

export const hashPassword = (password) => (
    bcrypt.hash(password, PASSWORD_SALT_ROUNDS)
)

export const verifyPassword = (password, passwordHash) => (
    bcrypt.compare(password, passwordHash)
)
