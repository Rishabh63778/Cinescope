import { Router } from "express"
import {
    getallmovies,
    getmovie,
    getmovieproviders,
    searchmovie,
    getgenres,
    getlanguages
} from "../controllers/movie.controller.js"
import { watchProvidersLimiter } from "../middleware/rateLimit.middleware.js"

const router = Router()

router.route("/").get(getallmovies)
router.route("/search").get(searchmovie)
router.route("/genres").get(getgenres)
router.route("/languages").get(getlanguages)
router.route("/:movieId/watch-providers").get(
    watchProvidersLimiter,
    getmovieproviders
)
router.route("/:movieId").get(getmovie)

export default router
