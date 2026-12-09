import mongoose from "mongoose"
import asynchandler from "../utils/asynchandler.js"

const SERVICE_NAME = "CineScope Backend"
const DB_PING_TIMEOUT_MS = 2000

const setNoCache = (res) => {
    res.set("Cache-Control", "no-store")
}

const isDatabaseConnected = () => mongoose.connection.readyState === 1

// Reuses the existing Mongoose connection pool. It does not open a new
// connection, and the timeout keeps readiness checks responsive if the
// database stops answering.
const pingDatabase = async () => {
    if (!isDatabaseConnected()) {
        return false
    }

    let timeoutId
    const timeout = new Promise((resolve, reject) => {
        timeoutId = setTimeout(
            () => reject(new Error("MongoDB readiness check timed out")),
            DB_PING_TIMEOUT_MS
        )
    })

    try {
        await Promise.race([
            mongoose.connection.db.admin().command({ ping: 1 }),
            timeout
        ])
        return true
    } catch {
        return false
    } finally {
        clearTimeout(timeoutId)
    }
}

const health = (req, res) => {
    setNoCache(res)

    return res.status(200).json({
        success: true,
        status: "UP",
        service: SERVICE_NAME,
        timestamp: new Date().toISOString()
    })
}

const readiness = asynchandler(async (req, res) => {
    let mongodbConnected = false

    try {
        mongodbConnected = await pingDatabase()
    } catch {
        mongodbConnected = false
    }

    const statusCode = mongodbConnected ? 200 : 503
    setNoCache(res)

    return res.status(statusCode).json({
        success: mongodbConnected,
        status: mongodbConnected ? "READY" : "NOT_READY",
        service: SERVICE_NAME,
        checks: {
            mongodb: {
                status: mongodbConnected ? "UP" : "DOWN"
            }
        },
        timestamp: new Date().toISOString()
    })
})

export { health, readiness }
