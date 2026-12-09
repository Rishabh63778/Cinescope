import { Router } from "express"
import {
    searchmulti,
    searchsuggestions
} from "../controllers/search.controller.js"

const router = Router()

router.route("/suggestions").get(searchsuggestions)
router.route("/multi").get(searchmulti)

export default router
