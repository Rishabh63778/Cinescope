import ApiError from "./apierror.js"

const parseCollectionId = (value) => {
    if (!/^\d+$/.test(String(value || ""))) {
        throw new ApiError(400, "Invalid collection id")
    }

    const collectionId = Number(value)

    if (!Number.isSafeInteger(collectionId) || collectionId < 1) {
        throw new ApiError(400, "Invalid collection id")
    }

    return collectionId
}

export default parseCollectionId
