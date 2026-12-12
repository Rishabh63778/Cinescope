import { Router } from "express"
import {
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
} from "../controllers/user.controller.js"
import { verifyJWT } from "../middleware/auth.middleware.js"
import { avatarUpload } from "../middleware/upload.middleware.js"
import {
    forgotPasswordEmailLimiter,
    forgotPasswordIpLimiter,
    resetPasswordLimiter,
    resetPasswordStatusLimiter
} from "../middleware/rateLimit.middleware.js"

const router = Router()

router.route("/register").post(registeruser)

router.route("/login").post(loginuser)
router.route("/logout").post(verifyJWT, logoutuser)
router.route("/refresh").post(refreshAccessToken)
router.route("/change-password").patch(verifyJWT, changepassword)
router.route("/currentuser").get(verifyJWT, getcurrentuser)
router.route("/update-account").patch(verifyJWT, updateuserdetails)
router.route("/avatar").patch(verifyJWT, avatarUpload, updateavatar)

// Public password-reset endpoints. The existing API is mounted at /users,
// so these resolve to /users/forgot-password and /users/reset-password/:token.
router.route("/forgot-password").post(
    forgotPasswordIpLimiter,
    forgotPasswordEmailLimiter,
    forgotPassword
)

router.route("/reset-password/:token")
    .get(resetPasswordStatusLimiter, getResetPasswordStatus)
    .post(resetPasswordLimiter, resetPassword)

export default router