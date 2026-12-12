import { Router } from "express"
import { getcollection } from "../controllers/collection.controller.js"

const router = Router()

router.route("/:collectionId").get(getcollection)

export default router
