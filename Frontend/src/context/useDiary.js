import { useContext } from "react"
import { DiaryContext } from "./diaryContext.js"

export function useDiary() {
    const context = useContext(DiaryContext)

    if (!context) {
        throw new Error("useDiary must be used inside a DiaryProvider")
    }

    return context
}
