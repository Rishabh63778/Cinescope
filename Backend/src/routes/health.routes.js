import { Router } from "express"
import { health, readiness } from "../controllers/health.controller.js"

const router = Router()

router.route("/").get(health)
router.route("/ready").get(readiness)

export default router
