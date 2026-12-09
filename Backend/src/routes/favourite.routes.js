import { Router } from "express"
import {
    getfavourites,
    addfavourite,
    removefavourite,
    checkfavourite
} from "../controllers/favourite.controller.js"
import { verifyJWT } from "../middleware/auth.middleware.js"

const router = Router()

router.route("/")
    .get(verifyJWT, getfavourites)
    .post(verifyJWT, addfavourite)

// Explicit media-type routes are the preferred API. The one-segment route
// remains for older clients and defaults to movie.
router.route("/:mediaType/:mediaId")
    .get(verifyJWT, checkfavourite)
    .delete(verifyJWT, removefavourite)

router.route("/:movieId")
    .get(verifyJWT, checkfavourite)
    .delete(verifyJWT, removefavourite)

export default router
