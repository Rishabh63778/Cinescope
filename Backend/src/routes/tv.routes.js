import { Router } from "express"
import {
    gettvshows,
    gettrendingtv,
    getpopulartv,
    gettopratedtv,
    getairingtodaytv,
    getontheairtv,
    getairingtv,
    getupcomingtv,
    gettvgenres,
    gettvbygenre,
    searchtv,
    gettv,
    gettvproviders,
    gettvcredits,
    gettvrecommendations,
    gettvsimilar,
    gettvseason,
    gettvepisode
} from "../controllers/tv.controller.js"
import { watchProvidersLimiter } from "../middleware/rateLimit.middleware.js"

const router = Router()

router.route("/").get(gettvshows)
router.route("/genres").get(gettvgenres)
router.route("/trending").get(gettrendingtv)
router.route("/popular").get(getpopulartv)
router.route("/top-rated").get(gettopratedtv)
router.route("/airing-today").get(getairingtodaytv)
router.route("/on-the-air").get(getontheairtv)
router.route("/airing").get(getairingtv)
router.route("/upcoming").get(getupcomingtv)
router.route("/search").get(searchtv)
router.route("/genre/:genreId").get(gettvbygenre)

router.route("/:tvId/credits").get(gettvcredits)
router.route("/:tvId/recommendations").get(gettvrecommendations)
router.route("/:tvId/similar").get(gettvsimilar)
router.route("/:tvId/watch-providers").get(
    watchProvidersLimiter,
    gettvproviders
)
router.route("/:tvId/season/:seasonNumber").get(gettvseason)
router.route("/:tvId/season/:seasonNumber/episode/:episodeNumber").get(gettvepisode)
router.route("/:tvId").get(gettv)

export default router
