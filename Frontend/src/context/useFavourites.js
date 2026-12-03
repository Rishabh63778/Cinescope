import { useContext } from "react"
import { FavouritesContext } from "./favouritesContext.js"

export function useFavourites() {
    const context = useContext(FavouritesContext)

    if (!context) {
        throw new Error("useFavourites must be used inside a FavouritesProvider")
    }

    return context
}
