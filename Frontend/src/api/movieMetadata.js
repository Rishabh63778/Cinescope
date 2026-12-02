import api from "./axios.js"

let genresPromise = null
let languagesPromise = null

export const fetchGenres = () => {
    if (!genresPromise) {
        genresPromise = api.get("/movies/genres")
            .then((response) => response.data.data || [])
            .catch((error) => {
                genresPromise = null
                throw error
            })
    }

    return genresPromise
}

export const fetchLanguages = () => {
    if (!languagesPromise) {
        languagesPromise = api.get("/movies/languages")
            .then((response) => response.data.data || [])
            .catch((error) => {
                languagesPromise = null
                throw error
            })
    }

    return languagesPromise
}
