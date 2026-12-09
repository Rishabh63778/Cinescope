import mongoose from "mongoose"
import { favourite } from "../models/favourite.models.js"

const migrateFavourites = async () => {
    // Older installs stored only movie favourites. Backfill a mediaType so
    // existing accounts keep working and can be queried by type.
    await favourite.updateMany(
        { mediaType: { $exists: false } },
        { $set: { mediaType: "movie" } }
    )

    const indexes = await favourite.collection.indexes()
    const legacyUniqueIndex = indexes.find((index) => (
        index.unique
        && index.key?.user
        && index.key?.movieId
        && !index.key?.mediaType
    ))

    if (legacyUniqueIndex) {
        await favourite.collection.dropIndex(legacyUniqueIndex.name)
    }

    // Recreate the compound unique index that includes mediaType.
    await favourite.syncIndexes()
}

const connectDB = async () => {
    try {
        const connectionInstance = await mongoose.connect(
            process.env.MONGODB_URI
        );

        console.log(
            `MongoDB connected !! DB HOST: ${connectionInstance.connection.host}`
        );

        try {
            await migrateFavourites()
        } catch (error) {
            console.error("Favourite index migration failed:", error.message)
        }

    } catch (error) {
        console.log("MONGODB connection FAILED ", error);
        process.exit(1);
    }
};

export default connectDB;
