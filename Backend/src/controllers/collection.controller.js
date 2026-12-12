import asynchandler from "../utils/asynchandler.js"
import apiresponse from "../utils/apiresponse.js"
import parseCollectionId from "../utils/collectionId.js"
import { getCollectionDetails } from "../services/tmdb.service.js"

const getcollection = asynchandler(async (req, res) => {
    const collectionId = parseCollectionId(req.params.collectionId)
    const collection = await getCollectionDetails(collectionId)

    return res.status(200).json(
        new apiresponse(200, collection, "Collection found successfully")
    )
})

export {
    getcollection
}
