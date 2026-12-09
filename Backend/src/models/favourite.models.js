import mongoose from "mongoose"

const favouriteschema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        required: true,
        index: true
    },

    // TMDB id shared by movies and TV shows. The mediaType field keeps the
    // namespace explicit so a movie and a show with the same numeric id can
    // live in the same collection without colliding.
    movieId: {
        type: Number,
        required: true,
        min: 1
    },

    mediaType: {
        type: String,
        enum: ["movie", "tv"],
        default: "movie",
        required: true
    }
}, {
    timestamps: true,
    collection: "user_favourites"
})

favouriteschema.index(
    { user: 1, mediaType: 1, movieId: 1 },
    { unique: true }
)

export const favourite = mongoose.model("favourite", favouriteschema)
