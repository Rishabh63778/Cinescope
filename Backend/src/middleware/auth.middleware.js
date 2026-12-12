import asynchandler from "../utils/asynchandler.js"
import jwt from "jsonwebtoken"
import ApiError from "../utils/apierror.js"
import { user } from "../models/user.models.js"

export const verifyJWT = asynchandler(async (req, res, next) => {
    const token = req.cookies?.AccessToken || req.header("Authorization")?.replace("Bearer ", "")

    if (!token) {
        throw new ApiError(401, "Unauthorized request")
    }

    let decoded

    try {
        decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)
    } catch (error) {
        throw new ApiError(401, error?.message || "Invalid Access Token")
    }

    // Database failures are server errors, not authentication failures.
    // Let them bubble up so a temporary outage does not look like an expired
    // session and trigger an unnecessary logout.
    const User = await user.findById(decoded?._id).select(
        "-password -RefreshToken +passwordChangedAt"
    )

    if (!User) {
        throw new ApiError(401, "Invalid Access Token")
    }

    // Password resets set passwordChangedAt. Existing access tokens for users
    // who never reset a password are unaffected because the field is absent.
    if (User.passwordChangedAt) {
        const changedAtSeconds = Math.floor(
            new Date(User.passwordChangedAt).getTime() / 1000
        )
        const issuedAtSeconds = Number(decoded?.iat)

        if (
            !Number.isFinite(issuedAtSeconds)
            || issuedAtSeconds < changedAtSeconds
        ) {
            throw new ApiError(401, "Session expired. Please sign in again.")
        }
    }

    req.user = User
    next()
})