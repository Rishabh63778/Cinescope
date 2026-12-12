// Reads an environment variable and removes matching wrapping quotes that can
// be introduced when values are pasted into a hosting dashboard. It never
// logs or returns the value to callers other than the intended consumer.
export const readEnv = (name) => {
    const raw = String(process.env[name] ?? "").trim()

    if (raw.length >= 2) {
        const first = raw[0]
        const last = raw[raw.length - 1]

        if (
            (first === '"' && last === '"')
            || (first === "'" && last === "'")
        ) {
            return raw.slice(1, -1).trim()
        }
    }

    return raw
}
