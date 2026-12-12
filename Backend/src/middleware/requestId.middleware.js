import crypto from "node:crypto"

const REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{8,128}$/

export const requestId = (req, res, next) => {
    const incoming = req.header("X-Request-Id")
    const id = (
        typeof incoming === "string" && REQUEST_ID_PATTERN.test(incoming)
    )
        ? incoming
        : crypto.randomUUID()

    req.id = id
    res.setHeader("X-Request-Id", id)
    next()
}
