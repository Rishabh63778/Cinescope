import {
    EMAIL_TAKEN_MESSAGE,
    USERNAME_TAKEN_MESSAGE
} from "../utils/validation.js"

const errorHandler = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err)
    }

    let statusCode = err.statusCode || err.status || 500
    let message = err.message || "Something went wrong"
    let errors = Array.isArray(err.errors) ? err.errors : []

    if (err.name === "ValidationError") {
        statusCode = 400
        message = Object.values(err.errors)
            .map((validationError) => validationError.message)
            .join(", ") || "Validation failed"
        errors = Object.values(err.errors).map((validationError) => ({
            field: validationError.path,
            message: validationError.message
        }))
    }

    if (err.name === "MulterError") {
        statusCode = err.code === "LIMIT_FILE_SIZE" ? 413 : 400
        message = err.code === "LIMIT_FILE_SIZE"
            ? "Profile picture must be 5 MB or smaller"
            : "Invalid profile picture upload"
        errors = [{
            field: "avatar",
            message
        }]
    }

    if (err.code === 11000) {
        const field = Object.keys(err.keyPattern || {})[0] || "unknown"

        statusCode = 409

        if (field === "email") {
            message = EMAIL_TAKEN_MESSAGE
        }
        else if (field === "username") {
            message = USERNAME_TAKEN_MESSAGE
        }
        else {
            message = "A record with these details already exists"
        }

        errors = [{ field, message }]
    }

    if (statusCode >= 500) {
        console.error(err)
    }

    return res.status(statusCode).json({
        statuscode: statusCode,
        success: false,
        message,
        data: null,
        errors
    })
}

const notFound = (req, res) => {
    return res.status(404).json({
        statuscode: 404,
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`,
        data: null,
        errors: []
    })
}

export { errorHandler, notFound }
