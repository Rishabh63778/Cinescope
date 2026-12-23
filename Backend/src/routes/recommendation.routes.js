import { Router } from "express"
import {
    getRecommended,
    getBecauseYouWatched,
    getSimilarToFavourites,
    getPreferredGenres,
    getDiscoverActors
} from "../controllers/recommendation.controller.js"
import { verifyJWT } from "../middleware/auth.middleware.js"
import { recommendationsLimiter } from "../middleware/rateLimit.middleware.js"

const router = Router()

// Every recommendation endpoint is private and derives identity only from
// the authenticated user on req.user.
router.use(verifyJWT)
router.use(recommendationsLimiter)

router.get("/", getRecommended)
router.get("/because-you-watched", getBecauseYouWatched)
router.get("/favourites", getSimilarToFavourites)
router.get("/genres", getPreferredGenres)
router.get("/actors", getDiscoverActors)

export default router
