import { Router } from "express"
import {
    createDiaryEntry,
    getDiaryEntries,
    getDiaryStats,
    getDiaryMonthlyStats,
    getDiaryYearlyStats,
    getWatchedTitles,
    getDiaryStatus,
    getDiaryEntry,
    updateDiaryEntry,
    deleteDiaryEntry
} from "../controllers/diary.controller.js"
import { verifyJWT } from "../middleware/auth.middleware.js"
import {
    diaryReadLimiter,
    diaryWriteLimiter,
    diaryStatsLimiter
} from "../middleware/rateLimit.middleware.js"

const router = Router()

// Every diary endpoint is private and scoped to req.user._id.
router.use(verifyJWT)

router.route("/")
    .get(diaryReadLimiter, getDiaryEntries)
    .post(diaryWriteLimiter, createDiaryEntry)

// Static paths must be declared before /:entryId.
router.get("/stats", diaryStatsLimiter, getDiaryStats)
router.get("/stats/monthly", diaryStatsLimiter, getDiaryMonthlyStats)
router.get("/stats/yearly", diaryStatsLimiter, getDiaryYearlyStats)
router.get("/watched", diaryReadLimiter, getWatchedTitles)
router.get("/status", diaryReadLimiter, getDiaryStatus)

router.route("/:entryId")
    .get(diaryReadLimiter, getDiaryEntry)
    .patch(diaryWriteLimiter, updateDiaryEntry)
    .delete(diaryWriteLimiter, deleteDiaryEntry)

export default router
