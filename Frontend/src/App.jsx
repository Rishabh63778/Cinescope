import { Routes, Route } from "react-router-dom"
import Register from "./pages/Register.jsx"
import Login from "./pages/Login.jsx"
import ForgotPassword from "./pages/ForgotPassword.jsx"
import ResetPassword from "./pages/ResetPassword.jsx"
import Home from "./pages/Home.jsx"
import MovieDisplay from "./pages/MovieDisplay.jsx"
import CollectionDetails from "./pages/CollectionDetails.jsx"
import MovieListing from "./pages/MovieListing.jsx"
import TvHome from "./pages/TvHome.jsx"
import TvListing from "./pages/TvListing.jsx"
import TvGenreHub from "./pages/TvGenreHub.jsx"
import TvDisplay from "./pages/TvDisplay.jsx"
import GenreHub from "./pages/GenreHub.jsx"
import Person from "./pages/Person.jsx"
import Favourites from "./pages/Favourites.jsx"
import Recommendations from "./pages/Recommendations.jsx"
import Diary from "./pages/Diary.jsx"
import Profile from "./pages/Profile.jsx"
import Search from "./pages/Search.jsx"
import NotFound from "./pages/NotFound.jsx"
import ProtectedRoute from "./components/ProtectedRoute.jsx"
import PublicOnlyRoute from "./components/PublicOnlyRoute.jsx"


function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={
          <PublicOnlyRoute>
            <Login />
          </PublicOnlyRoute>
        } />
        <Route path="/register" element={
          <PublicOnlyRoute>
            <Register />
          </PublicOnlyRoute>
        } />
        <Route path="/login" element={
          <PublicOnlyRoute>
            <Login />
          </PublicOnlyRoute>
        } />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/home" element={<Home />}></Route>
        <Route path="/search" element={<Search />} />
        <Route path="/movies" element={<MovieListing />} />
        <Route path="/movies/genre/:genreId" element={<MovieListing />} />
        <Route path="/movies/:listKey" element={<MovieListing />} />
        <Route path="/tv" element={<TvHome />} />
        <Route path="/tv/browse/:listKey" element={<TvListing />} />
        <Route path="/tv/genre/:genreId" element={<TvListing />} />
        <Route path="/tv/genres" element={<TvGenreHub />} />
        <Route path="/tv/:id" element={<TvDisplay />} />
        <Route path="/genres" element={<GenreHub />} />
        <Route path="/favourites" element={
          <ProtectedRoute>
            <Favourites />
          </ProtectedRoute>
        }></Route>
        <Route path="/diary" element={
          <ProtectedRoute>
            <Diary />
          </ProtectedRoute>
        }></Route>
        <Route path="/recommendations" element={
          <ProtectedRoute>
            <Recommendations />
          </ProtectedRoute>
        }></Route>
        <Route path="/profile" element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        }></Route>
        <Route path="/movie/:id" element={<MovieDisplay />} />
        <Route path="/collection/:collectionId" element={<CollectionDetails />} />
        <Route path="/person/:id" element={<Person />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  )
}

export default App
