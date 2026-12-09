import api from "./axios.js"

let tvGenresPromise = null

export const fetchTvGenres = () => {
    if (!tvGenresPromise) {
        tvGenresPromise = api.get("/tv/genres")
            .then((response) => response.data.data || [])
            .catch((error) => {
                tvGenresPromise = null
                throw error
            })
    }

    return tvGenresPromise
}
