import express from "express"
import cors from "cors"
import cookieparser from "cookie-parser"
import userRouter from "./routes/user.routes.js"
import authRouter from "./routes/auth.routes.js"
import movieRouter from "./routes/movie.routes.js"
import collectionRouter from "./routes/collection.routes.js"
import tvRouter from "./routes/tv.routes.js"
import personRouter from "./routes/person.routes.js"
import searchRouter from "./routes/search.routes.js"
import favouriteRouter from "./routes/favourite.routes.js"
import watchHistoryRouter from "./routes/watchHistory.routes.js"
import diaryRouter from "./routes/diary.routes.js"
import recommendationRouter from "./routes/recommendation.routes.js"
import healthRouter from "./routes/health.routes.js"
import { errorHandler, notFound } from "./middleware/error.middleware.js"
import { requestId } from "./middleware/requestId.middleware.js"

const app = express()

app.use(requestId)

// Render terminates TLS at one trusted reverse proxy. This is required for
// express-rate-limit to key requests by the real client IP in production.
// Local development does not trust forwarded headers.
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1)
}

const allowedOrigins = process.env.CORS_ORIGIN
  .split(",")
  .map(origin => origin.trim().replace(/\/$/, ""));

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));
app.use(express.json())
app.use(cookieparser())

app.get("/", (req, res) => {
    res.send("Movie Discovery API is running")
})

app.use("/health", healthRouter)
app.use("/users", userRouter)
app.use("/api/auth", authRouter)
app.use("/movies", movieRouter)
app.use("/collections", collectionRouter)
app.use("/tv", tvRouter)
app.use("/people", personRouter)
app.use("/search", searchRouter)
app.use("/favourites", favouriteRouter)
app.use("/watch-history", watchHistoryRouter)
app.use("/diary", diaryRouter)
app.use("/api/recommendations", recommendationRouter)

app.use(notFound)
app.use(errorHandler)

export default app
