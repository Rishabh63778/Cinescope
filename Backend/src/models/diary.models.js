import mongoose from "mongoose"

const genreSchema = new mongoose.Schema({
    id: {
        type: Number,
        required: true
    },
    name: {
        type: String,
        required: true,
        trim: true
    }
}, { _id: false })

const castMemberSchema = new mongoose.Schema({
    id: {
        type: Number,
        required: true
    },
    name: {
        type: String,
        required: true,
        trim: true
    },
    profilePath: {
        type: String,
        default: null
    },
    order: {
        type: Number,
        default: 0
    }
}, { _id: false })

const diaryEntrySchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        required: true,
        index: true
    },

    // Shared TMDB id namespace for movies and TV shows. mediaType keeps the
    // two namespaces separate. Unlike favourites, rewatches intentionally
    // allow multiple entries for the same user + title.
    tmdbId: {
        type: Number,
        required: true,
        min: 1
    },

    mediaType: {
        type: String,
        enum: ["movie", "tv"],
        required: true
    },

    watchedAt: {
        type: Date,
        required: true
    },

    // Compact metadata snapshot captured when the title is first logged.
    // Rewatches reuse it so history and statistics never depend on repeated
    // TMDB lookups, and still work if TMDB is temporarily unavailable.
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 300
    },

    posterPath: {
        type: String,
        default: null
    },

    releaseDate: {
        type: String,
        default: null
    },

    genres: {
        type: [genreSchema],
        default: []
    },

    cast: {
        type: [castMemberSchema],
        default: []
    }
}, {
    timestamps: true,
    collection: "user_diary_entries"
})

diaryEntrySchema.index({ user: 1, watchedAt: -1, _id: -1 })
diaryEntrySchema.index({ user: 1, mediaType: 1, watchedAt: -1, _id: -1 })
diaryEntrySchema.index({
    user: 1,
    mediaType: 1,
    tmdbId: 1,
    watchedAt: 1,
    _id: 1
})

export const diaryEntry = mongoose.model("diaryEntry", diaryEntrySchema)
