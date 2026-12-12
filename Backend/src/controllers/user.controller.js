import asynchandler from "../utils/asynchandler.js"
import { user } from "../models/user.models.js"
import ApiError from "../utils/apierror.js"
import apiresponse from "../utils/apiresponse.js"
import { uploadAvatar } from "../services/cloudinary.service.js"
import { authCookieOptions, getAuthCookieOptions } from "../utils/authCookie.js"
import {
    EMAIL_ERROR_MESSAGE,
    EMAIL_TAKEN_MESSAGE,
    PASSWORD_ERROR_MESSAGE,
    PASSWORD_MIN_LENGTH,
    USERNAME_TAKEN_MESSAGE,
    getRegistrationFieldErrors,
    isValidEmail,
    normalizeEmail
} from "../utils/validation.js"
import {
    FORGOT_PASSWORD_GENERIC_MESSAGE,
    RESET_PASSWORD_SUCCESS_MESSAGE,
    RESET_TOKEN_INVALID_MESSAGE,
    buildPasswordResetUrl,
    generatePasswordResetToken,
    getPasswordResetExpiry,
    hashPasswordResetToken,
    isValidPasswordResetToken
} from "../utils/passwordReset.js"
import { hashPassword } from "../utils/password.js"
import {
    EmailConfigurationError,
    sendPasswordResetEmail
} from "../services/email.service.js"
import jwt from "jsonwebtoken"

const generatetokens = async (id) => {
    try {
        const User = await user.findById(id)
        const accesstoken = User.generateAccessToken()
        const refreshtoken = User.generateRefreshToken()

        User.RefreshToken = refreshtoken
        await User.save({ validateBeforeSave: false })

        return { accesstoken, refreshtoken }
    } catch (error) {
        console.log(error)
        throw new ApiError(500, "Couldn't generate tokens")
    }
}

const registeruser = asynchandler(async (req, res) => {
    const { fullName, email, password, username } = req.body || {}

    const fieldErrors = getRegistrationFieldErrors({
        fullName,
        username,
        email,
        password
    })
    const errorEntries = Object.entries(fieldErrors)

    if (errorEntries.length) {
        throw new ApiError(
            400,
            errorEntries[0][1],
            errorEntries.map(([field, message]) => ({ field, message }))
        )
    }

    const normalizedEmail = normalizeEmail(email)

    // Also match records created before email normalization existed so an
    // uppercase variant cannot be registered as a second account.
    const [emailOwner, usernameOwner] = await Promise.all([
        user.findOne({ email: normalizedEmail }).collation({ locale: "en", strength: 2 }),
        user.findOne({ username })
    ])

    if (emailOwner) {
        throw new ApiError(409, EMAIL_TAKEN_MESSAGE, [
            { field: "email", message: EMAIL_TAKEN_MESSAGE }
        ])
    }

    if (usernameOwner) {
        throw new ApiError(409, USERNAME_TAKEN_MESSAGE, [
            { field: "username", message: USERNAME_TAKEN_MESSAGE }
        ])
    }

    const User = await user.create({
        fullName: fullName.trim(),
        username,
        email: normalizedEmail,
        password
    })

    const createdUser = await user.findById(User._id).select(
        "-password -RefreshToken"
    )

    if (!createdUser) {
        throw new ApiError(500, "Couldn't register the user")
    }

    return res.status(201).json(
        new apiresponse(201, createdUser, "User registered successfully")
    )
})

const loginuser = asynchandler(async (req, res) => {
    const { email, password, username } = req.body || {}
    if (!(username || email)) {
        throw new ApiError(400, "Username or email is required")
    }

    const normalizedEmail = normalizeEmail(email)
    let User = null

    if (username) {
        User = await user.findOne({ username })
    }

    if (!User && normalizedEmail) {
        // Match the lowercase format used for new registrations as well as
        // mixed-case addresses stored before normalization was introduced.
        User = await user.findOne({ email: normalizedEmail }).collation({
            locale: "en",
            strength: 2
        })
    }

    if (!User) {
        throw new ApiError(404, "User does not exist")
    }

    const passwordvalid = await User.checkpassword(password)
    if (!passwordvalid) {
        throw new ApiError(401, "Password is incorrect")
    }

    const { accesstoken, refreshtoken } = await generatetokens(User._id)

    const loggedinUser = await user.findById(User._id).select("-password -RefreshToken")

    return res.status(200)
        .cookie("AccessToken", accesstoken, getAuthCookieOptions(accesstoken))
        .cookie("RefreshToken", refreshtoken, getAuthCookieOptions(refreshtoken))
        .json(
            new apiresponse(
                200,
                { user: loggedinUser },
                "User logged in successfully"
            )
        )
})

const logoutuser = asynchandler(async (req, res) => {
    await user.findByIdAndUpdate(
        req.user._id,
        {
            $unset: {
                RefreshToken: 1
            }
        }
    )

    return res
        .status(200)
        .clearCookie("AccessToken", authCookieOptions)
        .clearCookie("RefreshToken", authCookieOptions)
        .json(new apiresponse(200, {}, "User logged Out"))
})

const refreshAccessToken = asynchandler(async (req, res) => {
    const incomingRefreshToken = req.cookies?.RefreshToken || req.body?.refreshtoken

    const clearAuthCookies = () => {
        res.clearCookie("AccessToken", authCookieOptions)
        res.clearCookie("RefreshToken", authCookieOptions)
    }

    if (!incomingRefreshToken) {
        clearAuthCookies()
        throw new ApiError(401, "Unauthorized request")
    }

    let decoded

    try {
        decoded = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET)
    } catch (error) {
        clearAuthCookies()
        throw new ApiError(401, error?.message || "Invalid refresh token")
    }

    const User = await user.findById(decoded._id).select("+passwordChangedAt")
    if (!User) {
        clearAuthCookies()
        throw new ApiError(401, "Invalid refresh token")
    }

    if (incomingRefreshToken !== User?.RefreshToken) {
        clearAuthCookies()
        throw new ApiError(401, "Refresh token is expired or used")
    }

    // A password reset invalidates every refresh token issued before it.
    // passwordChangedAt is optional so sessions for users who have never
    // reset a password continue to behave exactly as before.
    if (User.passwordChangedAt) {
        const changedAtSeconds = Math.floor(
            new Date(User.passwordChangedAt).getTime() / 1000
        )
        const issuedAtSeconds = Number(decoded?.iat)

        if (
            !Number.isFinite(issuedAtSeconds)
            || issuedAtSeconds < changedAtSeconds
        ) {
            clearAuthCookies()
            throw new ApiError(401, "Refresh token is expired or used")
        }
    }

    const accesstoken = User.generateAccessToken()
    const newrefreshtoken = User.generateRefreshToken()

    // Rotate the refresh token with a compare-and-swap update. If a password
    // reset (or another refresh) wins the race, this matches no document and
    // the old credentials cannot be revived.
    const rotatedUser = await user.findOneAndUpdate(
        {
            _id: User._id,
            RefreshToken: incomingRefreshToken,
            passwordChangedAt: User.passwordChangedAt || null
        },
        {
            $set: {
                RefreshToken: newrefreshtoken
            }
        },
        { new: true }
    )

    if (!rotatedUser) {
        clearAuthCookies()
        throw new ApiError(401, "Refresh token is expired or used")
    }

    return res
        .status(200)
        .cookie("AccessToken", accesstoken, getAuthCookieOptions(accesstoken))
        .cookie("RefreshToken", newrefreshtoken, getAuthCookieOptions(newrefreshtoken))
        .json(
            new apiresponse(
                200,
                {},
                "Access token refreshed"
            )
        )
})

const changepassword = asynchandler(async (req, res) => {
    const { oldpassword, newpassword } = req.body
    if (!oldpassword || !newpassword) {
        throw new ApiError(400, "Both passwords are required")
    }
    const User = await user.findById(req.user?._id)
    if (!User) {
        throw new ApiError(404, "User not found")
    }
    const ispasswordcorrect = await User.checkpassword(oldpassword)
    if (!ispasswordcorrect) {
        throw new ApiError(400, "Enter correct password")
    }
    User.password = newpassword
    await User.save({ validateBeforeSave: false })

    return res.status(200).json(new apiresponse(200, {}, "password changed successfully"))
})

const logPasswordResetEmailFailure = (error) => {
    // Never log the reset URL, raw token, hash, or recipient address.
    const reason = error instanceof EmailConfigurationError
        ? "email delivery is not configured (RESEND_API_KEY/EMAIL_FROM)"
        : "the email provider could not deliver the message"

    console.error(`Password reset email was not sent: ${reason}.`)
}

const forgotPassword = asynchandler(async (req, res) => {
    const { email } = req.body || {}

    if (!isValidEmail(email)) {
        throw new ApiError(400, EMAIL_ERROR_MESSAGE, [
            { field: "email", message: EMAIL_ERROR_MESSAGE }
        ])
    }

    const normalizedEmail = normalizeEmail(email)

    const existingUser = await user.findOne({ email: normalizedEmail }).collation({
        locale: "en",
        strength: 2
    })

    if (existingUser) {
        const rawToken = generatePasswordResetToken()
        const tokenHash = hashPasswordResetToken(rawToken)
        const expiresAt = getPasswordResetExpiry()

        // Only the SHA-256 digest is persisted. A new request replaces any
        // previous token, so only the most recent email can be used.
        await user.findByIdAndUpdate(existingUser._id, {
            $set: {
                resetPasswordTokenHash: tokenHash,
                resetPasswordExpires: expiresAt
            }
        })

        try {
            const resetUrl = buildPasswordResetUrl(rawToken)

            await sendPasswordResetEmail({
                to: normalizedEmail,
                resetUrl
            })
        } catch (error) {
            // Email failures are deliberately swallowed so the API response
            // cannot be used to determine whether the account exists.
            logPasswordResetEmailFailure(error)
        }
    }

    res.set("Cache-Control", "no-store")

    return res.status(200).json(
        new apiresponse(200, {}, FORGOT_PASSWORD_GENERIC_MESSAGE)
    )
})

const getResetPasswordStatus = asynchandler(async (req, res) => {
    res.set("Cache-Control", "no-store")

    const { token } = req.params

    if (!isValidPasswordResetToken(token)) {
        throw new ApiError(400, RESET_TOKEN_INVALID_MESSAGE)
    }

    const matchingUser = await user.findOne({
        resetPasswordTokenHash: hashPasswordResetToken(token),
        resetPasswordExpires: { $gt: new Date() }
    }).select("_id")

    if (!matchingUser) {
        throw new ApiError(400, RESET_TOKEN_INVALID_MESSAGE)
    }

    return res.status(200).json(
        new apiresponse(200, { valid: true }, "Password reset link is valid")
    )
})

const resetPassword = asynchandler(async (req, res) => {
    res.set("Cache-Control", "no-store")

    const { token } = req.params
    const { password } = req.body || {}

    if (!isValidPasswordResetToken(token)) {
        throw new ApiError(400, RESET_TOKEN_INVALID_MESSAGE)
    }

    if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) {
        throw new ApiError(400, PASSWORD_ERROR_MESSAGE, [
            { field: "password", message: PASSWORD_ERROR_MESSAGE }
        ])
    }

    const tokenHash = hashPasswordResetToken(token)

    // Check the token before doing expensive bcrypt work. The update below
    // re-checks the token and a fresh expiry timestamp atomically, so a token
    // that expires or is consumed during hashing still cannot be used.
    const matchingUser = await user.findOne({
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpires: { $gt: new Date() }
    }).select("_id")

    if (!matchingUser) {
        throw new ApiError(400, RESET_TOKEN_INVALID_MESSAGE)
    }

    const hashedPassword = await hashPassword(password)
    const passwordChangedAt = new Date()

    const updatedUser = await user.findOneAndUpdate(
        {
            resetPasswordTokenHash: tokenHash,
            resetPasswordExpires: { $gt: new Date() }
        },
        {
            $set: {
                password: hashedPassword,
                passwordChangedAt
            },
            $unset: {
                resetPasswordTokenHash: 1,
                resetPasswordExpires: 1,
                RefreshToken: 1
            }
        },
        { new: true }
    ).select("_id")

    if (!updatedUser) {
        throw new ApiError(400, RESET_TOKEN_INVALID_MESSAGE)
    }

    return res
        .status(200)
        .clearCookie("AccessToken", authCookieOptions)
        .clearCookie("RefreshToken", authCookieOptions)
        .json(
            new apiresponse(200, {}, RESET_PASSWORD_SUCCESS_MESSAGE)
        )
})

const getSafeUser = (User) => ({
    _id: User._id,
    fullName: User.fullName || User.username,
    username: User.username,
    email: User.email,
    avatar: User.avatar || "",
    createdAt: User.createdAt,
    updatedAt: User.updatedAt
})

const getcurrentuser = asynchandler(async (req, res) => {
    return res.status(200).json(
        new apiresponse(200, getSafeUser(req.user), "Current user fetched successfully")
    )
})

const updateavatar = asynchandler(async (req, res) => {
    if (!req.file) {
        throw new ApiError(400, "Profile picture is required")
    }

    const { url, publicId } = await uploadAvatar(req.file, req.user._id)

    const User = await user.findByIdAndUpdate(
        req.user._id,
        {
            $set: {
                avatar: url,
                avatarPublicId: publicId
            }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    ).select("-password -RefreshToken")

    if (!User) {
        throw new ApiError(404, "User not found")
    }

    return res.status(200).json(
        new apiresponse(200, getSafeUser(User), "Profile picture updated successfully")
    )
})

const updateuserdetails = asynchandler(async (req, res) => {
    const { fullName, username, email } = req.body

    if (!fullName && !username && !email) {
        throw new ApiError(400, "Enter details to change")
    }

    const updated = {}

    if (fullName) updated.fullName = fullName
    if (username) updated.username = username
    if (email) updated.email = email

    const User = await user.findByIdAndUpdate(
        req.user?._id,
        {
            $set: updated
        },
        {
            returnDocument: "after"
        }
    ).select("-password -RefreshToken")

    return res.status(200).json(new apiresponse(200, User, "Account details updated successfully"))

})


export {
    registeruser,
    loginuser,
    logoutuser,
    refreshAccessToken,
    changepassword,
    forgotPassword,
    getResetPasswordStatus,
    resetPassword,
    getcurrentuser,
    updateuserdetails,
    updateavatar
}