<p align="center">
  <img src="Frontend/public/favicon.svg" alt="CineScope logo" width="88" />
</p>

<h1 align="center">CineScope</h1>

<p align="center">
  A full-stack movie and TV discovery platform for browsing catalogues, exploring the people behind the screen, and curating a personal cinema library.
</p>

<p align="center">
  <a href="https://github.com/Rishabh63778/Fullstack/stargazers"><img src="https://img.shields.io/github/stars/Rishabh63778/Fullstack?style=flat-square&color=e8b25c" alt="GitHub stars" /></a>
  <a href="https://github.com/Rishabh63778/Fullstack/forks"><img src="https://img.shields.io/github/forks/Rishabh63778/Fullstack?style=flat-square&color=e8b25c" alt="GitHub forks" /></a>
  <a href="https://github.com/Rishabh63778/Fullstack/issues"><img src="https://img.shields.io/github/issues/Rishabh63778/Fullstack?style=flat-square&color=e8b25c" alt="GitHub issues" /></a>
  <img src="https://img.shields.io/badge/license-ISC-blue?style=flat-square" alt="ISC License" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white&style=flat-square" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white&style=flat-square" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white&style=flat-square" alt="Express 5" />
  <img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white&style=flat-square" alt="MongoDB Atlas" />
  <img src="https://img.shields.io/badge/TMDB-API-01B4E4?logo=themoviedatabase&logoColor=white&style=flat-square" alt="TMDB API" />
</p>

CineScope is a single-page React application backed by an Express REST API. It pulls movie, TV and people data from [TMDB](https://www.themoviedb.org/), normalises it into a stable API shape, and layers on user accounts, favourites, profile pictures and watch progress. TMDB and Cloudinary credentials stay on the server — the browser only talks to the CineScope API.

The project is built for **discovery**, not streaming. It embeds official YouTube trailers and links out to IMDb and other sources rather than hosting video content.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Backend Setup](#backend-setup)
  - [Frontend Setup](#frontend-setup)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
  - [Response Format](#response-format)
  - [Authentication and Account](#authentication-and-account)
  - [Movies](#movies)
  - [TV Shows](#tv-shows)
  - [People](#people)
  - [Search](#search)
  - [Favourites](#favourites)
  - [Watch History](#watch-history)
- [Data Models](#data-models)
- [Implementation Notes](#implementation-notes)
- [Available Scripts](#available-scripts)
- [Deployment](#deployment)
- [Known Limitations and Ideas](#known-limitations-and-ideas)
- [Acknowledgements](#acknowledgements)
- [License](#license)

## Features

### Movie discovery

- Curated movie lists: trending, popular, top rated, now playing and upcoming.
- A genre hub with ranked movies in each genre.
- Filters for genre, release year, minimum TMDB rating, original language and sort order.
- Paginated catalogue pages with responsive movie cards and loading skeletons.
- A featured hero, trending rows and a genre spotlight on the home page.

### TV discovery

- TV categories: trending, popular, top rated, airing today, on the air, currently airing and upcoming.
- A dedicated TV home, genre hub and paginated browse pages.
- Show detail pages with seasons, episodes, aggregate cast and crew, key crew, networks, external links, similar shows and recommendations.
- Season selectors and episode cards with air dates, runtimes, ratings, guest stars and stills.

### Search

- Unified multi-search across movies, TV shows and people.
- Debounced autocomplete in the navbar with keyboard navigation.
- Result tabs for all results, movies, TV shows and people.
- Paginated full search results with direct links into detail pages.

### People

- Person profiles with biography, birth/death dates, place of birth, aliases and known-for credits.
- Filmography split into acting, directing, writing and production, with movie/TV filters and incremental loading.
- External links to IMDb, Wikidata, Instagram, X/Twitter, Facebook, TikTok and YouTube when available.
- Verified awards and nominations sourced from Wikidata, with graceful "unavailable" states instead of fabricated data.

### Accounts and library

- Registration and login with hashed passwords and persistent JWT access/refresh tokens in `httpOnly` cookies.
- Protected routes for favourites and profile pages.
- Favourites support both movies and TV shows with optimistic UI updates and toast feedback.
- Profile page with avatar upload, client-side cropping and Cloudinary storage.
- Backend endpoints for watch history and continue watching, including progress tracking.
- Account update and password change endpoints.

### Presentation and resilience

- Custom dark cinema-inspired design system with CSS variables, component styles and accessible focus states.
- Fully responsive layouts, mobile navigation and a profile dropdown.
- Skeleton loaders, per-section retry states, empty states, accessible labels and ARIA attributes.
- Server-side TTL caching and in-flight request de-duplication to reduce TMDB latency and rate-limit pressure.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, React Router 7, Vite 8, Axios |
| Styling | Custom CSS design system; Tailwind CSS 4 configured through the Vite plugin |
| Backend | Node.js, Express 5 |
| Database | MongoDB Atlas with Mongoose 9 |
| Authentication | JSON Web Tokens (`jsonwebtoken`), `bcrypt`, `cookie-parser` |
| File uploads | Multer (in-memory) and Cloudinary |
| External data | TMDB API (v4 read access token), Wikidata |
| Tooling | npm, Nodemon, ESLint |

## Architecture

```mermaid
flowchart LR
    A["React SPA<br/>Vite dev server :5173"] -->|"Axios + credentials"| B["Express API<br/>:3000"]
    B -->|"Mongoose"| C[(MongoDB Atlas)]
    B -->|"Bearer token"| D["TMDB API"]
    B -->|"Public API"| E["Wikidata"]
    B -->|"Upload API"| F["Cloudinary"]
```

The frontend is a client-side React Router application. Axios is configured with `withCredentials: true`, so the browser sends the access and refresh cookies to the API. The API validates sessions with the `verifyJWT` middleware, proxies external services, and returns a consistent JSON envelope.

Key design choices:

- **The backend is the only TMDB client.** The access token never reaches the browser, and TMDB payloads are normalised before leaving the API.
- **External IDs are stored, not snapshots.** Favourites and watch history keep TMDB IDs; titles, posters, ratings and other metadata are enriched from TMDB when the library is read, so data stays fresh.
- **Failures degrade gracefully.** Unavailable library titles are returned with an `unavailable` flag, awards return an explanatory reason when Wikidata has no data, and the UI offers retries instead of blank screens.
- **Caching is in-process.** Small TTL caches and pending-request maps keep repeated page loads from hammering TMDB. This is intentionally simple and works well for a single-instance deployment.

## Project Structure

```text
Fullstack/
├── Backend/
│   ├── src/
│   │   ├── controllers/          # Request validation and response shaping
│   │   ├── db/                   # MongoDB connection and index migration
│   │   ├── middleware/           # JWT auth, upload handling, errors
│   │   ├── models/               # User, Favourite, WatchHistory schemas
│   │   ├── routes/               # Express routers
│   │   ├── services/             # TMDB, Wikidata, Cloudinary, library helpers
│   │   ├── utils/                # ApiError, ApiResponse, parsers, async wrapper
│   │   ├── app.js                # Express app and middleware
│   │   └── index.js              # Server bootstrap
│   ├── .env.example
│   └── package.json
├── Frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── api/                  # Axios client and metadata helpers
│   │   ├── components/           # Cards, navbar, modals, shared UI
│   │   ├── constants/            # Movie and TV list definitions
│   │   ├── context/              # Auth, favourites and toast providers
│   │   ├── pages/                # Route-level screens
│   │   ├── styles/               # Per-page and design-system CSS
│   │   ├── utils/                # Formatting and navigation helpers
│   │   ├── App.jsx               # Route table
│   │   └── main.jsx              # React root and providers
│   ├── .env.example
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- **Node.js 20.19+ or 22.12+** (Node 24 is recommended; Node 21 is outside Vite 8's supported range).
- **npm** (the repository uses `package-lock.json`).
- A **MongoDB** connection string — [MongoDB Atlas](https://www.mongodb.com/atlas) is the intended setup.
- A **TMDB** account with a v4 read access token. Create one under *Settings → API* on [themoviedb.org](https://www.themoviedb.org/settings/api).
- A **Cloudinary** account for avatar uploads. The rest of the app works without it; only the profile picture upload needs it.

### Backend Setup

```bash
git clone https://github.com/Rishabh63778/Fullstack.git
cd Fullstack/Backend
npm install
```

Create the environment file and fill in the values described in [Environment Variables](#environment-variables):

```bash
# Windows
copy .env.example .env

# macOS / Linux
cp .env.example .env
```

Start the development server:

```bash
npm run dev
```

The API runs at **http://localhost:3000**. Visiting the root returns:

```text
Movie Discovery API is running
```

### Frontend Setup

In a second terminal:

```bash
cd Fullstack/Frontend
npm install
```

Create the frontend environment file:

```bash
# Windows
copy .env.example .env

# macOS / Linux
cp .env.example .env
```

Start Vite:

```bash
npm run dev
```

The app runs at **http://localhost:5173**. Keep `CORS_ORIGIN` in `Backend/.env` pointing at this origin, and `VITE_API_BASE_URL` in `Frontend/.env` pointing at the API.

> **Note:** the API uses `secure` cookies. Browsers treat `localhost` as a secure context, so development over HTTP works. In production both apps should be served over HTTPS.

## Environment Variables

### Backend — `Backend/.env`

| Variable | Required | Example / default | Purpose |
| --- | --- | --- | --- |
| `PORT` | No | `3000` | API port |
| `CORS_ORIGIN` | Yes | `http://localhost:5173` | Exact frontend origin allowed by CORS |
| `MONGODB_URI` | Yes | `mongodb+srv://...` | MongoDB Atlas connection string |
| `ACCESS_TOKEN_SECRET` | Yes | Long random string | Signs short-lived access tokens |
| `ACCESS_TOKEN_EXPIRY` | Yes | `1d` | Access token lifetime; also determines the `AccessToken` cookie lifetime |
| `REFRESH_TOKEN_SECRET` | Yes | Long random string | Signs refresh tokens |
| `REFRESH_TOKEN_EXPIRY` | Yes | `10d` | Refresh token lifetime; also determines the `RefreshToken` cookie lifetime |
| `AUTH_COOKIE_SAME_SITE` | No | `none` in production, `lax` in development | Override the auth cookie SameSite mode |
| `AUTH_COOKIE_SECURE` | No | `true` in production | Override the auth cookie Secure flag |
| `TMDB_ACCESS_TOKEN` | Yes | TMDB v4 read token | Server-side TMDB authentication |
| `TMDB_BASE_URL` | No | `https://api.themoviedb.org/3` | TMDB API base URL |
| `TMDB_IMAGE_BASE_URL` | No | `https://image.tmdb.org/t/p/` | TMDB image CDN base URL |
| `TMDB_LANGUAGE` | No | `en-US` | Default TMDB language |
| `CLOUDINARY_URL` | One form required | `cloudinary://key:secret@cloud` | Cloudinary credentials in URL form |
| `CLOUDINARY_CLOUD_NAME` | One form required | — | Alternative to `CLOUDINARY_URL` |
| `CLOUDINARY_API_KEY` | One form required | — | Alternative to `CLOUDINARY_URL` |
| `CLOUDINARY_API_SECRET` | One form required | — | Alternative to `CLOUDINARY_URL` |

Use either `CLOUDINARY_URL` or the three separate `CLOUDINARY_*` values. If `CLOUDINARY_URL` is set it takes precedence.

### Frontend — `Frontend/.env`

| Variable | Required | Example | Purpose |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | No | `http://localhost:3000` | API origin; defaults to `http://localhost:3000` |

Vite inlines `VITE_*` values at build time, so set this before `npm run build` in production.

## API Reference

Base URL: `http://localhost:3000`

Routes marked **Auth** require a valid access token. The API reads the `AccessToken` cookie first and also accepts an `Authorization: Bearer <token>` header.

### Response Format

Successful responses:

```json
{
  "statuscode": 200,
  "data": {},
  "message": "Movies fetched successfully",
  "success": true
}
```

Errors:

```json
{
  "statuscode": 401,
  "success": false,
  "message": "Unauthorized request",
  "data": null,
  "errors": []
}
```

TMDB-backed list endpoints accept a `page` parameter. It defaults to `1` and is capped at `500`; endpoints that are not paginated say so in their descriptions.

### Authentication and Account

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/users/register` | No | Create an account with `fullName`, `username`, `email`, `password` |
| `POST` | `/users/login` | No | Log in with `email` or `username` plus `password`; sets cookies |
| `POST` | `/users/logout` | Yes | Clear the session and remove the stored refresh token |
| `POST` | `/users/refresh` | No | Rotate the access and refresh tokens using the refresh cookie |
| `GET` | `/users/currentuser` | Yes | Return the authenticated user without sensitive fields |
| `GET` | `/api/auth/me` | Yes | Alias of `/users/currentuser` used by the frontend |
| `PATCH` | `/users/update-account` | Yes | Update `fullName`, `username` and/or `email` |
| `PATCH` | `/users/change-password` | Yes | Change password with `oldpassword` and `newpassword` |
| `PATCH` | `/users/avatar` | Yes | Upload a profile picture as multipart form field `avatar` |

Login and refresh set two persistent `httpOnly` cookies: `AccessToken` and `RefreshToken`. The tokens are never returned in the response body or exposed to JavaScript. Each cookie's `Max-Age` is derived from its JWT `exp` claim, so it expires no later than the corresponding token.

### Movies

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/movies` | List movies by category, with optional filters |
| `GET` | `/movies/search?query=...&page=1` | Search movies by title |
| `GET` | `/movies/genres` | All movie genres |
| `GET` | `/movies/languages` | Supported original languages |
| `GET` | `/movies/:movieId` | Movie details, cast, key crew, trailer, similar and recommended movies |

`GET /movies` query parameters:

| Parameter | Values | Notes |
| --- | --- | --- |
| `category` | `trending`, `popular`, `top_rated`, `upcoming`, `now_playing` | Defaults to `trending` |
| `page` | `1`–`500` | Defaults to `1` |
| `genre` | Genre name or numeric TMDB genre ID | Example: `Action` or `28` |
| `year` | Four-digit year | Between 1888 and the current year + 5 |
| `minRating` | `0`–`10` | Values above `0` switch to TMDB discover mode |
| `language` | ISO 639-1 code | Example: `en`, `fr`, `ja` |
| `sortBy` | `popularity`, `rating`, `release_date` | Rating sorts enforce a minimum vote count |

Providing any filter switches the request from a category endpoint to TMDB's discover endpoint, so filters and categories can be combined.

### TV Shows

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/tv?category=...&page=1` | List TV shows by category |
| `GET` | `/tv/trending?window=day\|week` | Trending TV shows |
| `GET` | `/tv/popular` | Popular TV shows |
| `GET` | `/tv/top-rated` | Top-rated TV shows |
| `GET` | `/tv/airing-today` | Shows airing today |
| `GET` | `/tv/on-the-air` | Shows currently on the air |
| `GET` | `/tv/airing` | Returning series that have started airing |
| `GET` | `/tv/upcoming` | Shows with a future first air date |
| `GET` | `/tv/genres` | All TV genres |
| `GET` | `/tv/genre/:genreId` | TV shows in a genre (name or numeric ID) |
| `GET` | `/tv/search?query=...&page=1` | Search TV shows |
| `GET` | `/tv/:tvId` | Show details, seasons, cast, crew, trailer and external IDs |
| `GET` | `/tv/:tvId/credits` | Aggregate cast and crew |
| `GET` | `/tv/:tvId/recommendations` | Recommended shows |
| `GET` | `/tv/:tvId/similar` | Similar shows |
| `GET` | `/tv/:tvId/season/:seasonNumber` | Season details and episodes |
| `GET` | `/tv/:tvId/season/:seasonNumber/episode/:episodeNumber` | Single episode details |

Valid `category` values are `trending`, `popular`, `top_rated`, `airing_today`, `on_the_air`, `airing` and `upcoming`.

### People

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/people/:personId` | Person profile, external IDs and categorised filmography |
| `GET` | `/people/:personId/awards` | Awards and nominations verified through Wikidata |

The person response includes `filmography.acting`, `directing`, `writing`, `production` and per-category counts. Awards return `available: false` with a `reason` when Wikidata has no linked record or no award data.

### Search

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/search/multi?query=...&page=1` | Search movies, TV shows and people together |
| `GET` | `/search/suggestions?query=...` | Up to 10 lightweight autocomplete results |

The multi-search response includes combined `results` plus separate `movies`, `tv` and `people` arrays and a `counts` summary.

### Favourites

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/favourites` | Yes | Favourites enriched with current TMDB metadata |
| `GET` | `/favourites?type=movie\|tv` | Yes | Filter favourites by media type |
| `POST` | `/favourites` | Yes | Add a favourite with `{ "movieId": 603, "mediaType": "movie" }` |
| `GET` | `/favourites/:mediaType/:mediaId` | Yes | Check whether an item is favourited |
| `DELETE` | `/favourites/:mediaType/:mediaId` | Yes | Remove a favourite |

A legacy one-segment route, `/favourites/:movieId`, defaults to `mediaType: "movie"` for older clients.

### Watch History

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/watch-history` | Yes | Full history sorted by most recently watched |
| `GET` | `/watch-history/continue-watching` | Yes | Up to 20 items with progress below 99% |
| `PUT` / `PATCH` | `/watch-history` | Yes | Upsert progress with `{ "movieId": 603, "progress": 42 }` |
| `DELETE` | `/watch-history/:movieId` | Yes | Remove an item from history |

`progress` is a number between `0` and `100`. Entries at `99` or above are treated as completed by the continue-watching endpoint.

### Example Request

```bash
curl "http://localhost:3000/movies?category=top_rated&genre=28&minRating=8&sortBy=rating&page=1"
```

## Data Models

MongoDB collections use timestamps and are accessed through Mongoose.

| Model | Collection | Key fields | Constraints |
| --- | --- | --- | --- |
| `User` | `users` | `fullName`, `username`, `email`, `password`, `avatar`, `avatarPublicId`, `RefreshToken` | `username` and `email` are unique; passwords are bcrypt-hashed in a pre-save hook |
| `Favourite` | `user_favourites` | `user`, `movieId`, `mediaType` (`movie` or `tv`) | Unique compound index on `user + mediaType + movieId` |
| `WatchHistory` | `user_watch_history` | `user`, `movieId`, `progress` (0–100), `watchedAt` | Unique compound index on `user + movieId`; sorted index on `user + watchedAt` |

On startup the backend runs a small migration that backfills `mediaType` for older favourite records and replaces the legacy unique index with the compound one.

The API never stores movie metadata in MongoDB — only TMDB IDs and user-specific state. On read, `library.service.js` enriches entries with bounded concurrency and marks titles that can no longer be fetched as unavailable.

## Implementation Notes

### TMDB service layer

- All TMDB traffic goes through `Backend/src/services/tmdb.service.js` using the v4 bearer token, a 10-second timeout and consistent `ApiError` mapping.
- Movie and TV payloads are normalised into a single shape (`posterUrl`, `backdropUrl`, `rating`, `genres`, `mediaType`, etc.) so frontend components stay simple.
- A bounded in-memory cache stores list and detail responses for 5 minutes and genre/language data for 24 hours. Concurrent requests for the same resource share one in-flight promise.
- The service handles category endpoints, discover queries, aggregate credits, seasons, episodes, external IDs, filmography and summary lookups.

### Authentication

- Access and refresh tokens are signed with separate secrets and lifetimes from the environment.
- Refresh tokens are stored on the user document and rotated on every refresh; logging out removes the stored token.
- `verifyJWT` accepts the cookie or a Bearer header and loads the user without the password and refresh token fields. Invalid or expired JWTs return `401`; database and other server failures remain `500` so a temporary outage is not mistaken for an expired session.
- Cookies are persistent, `httpOnly` and `secure`; the CORS configuration allows credentials only from `CORS_ORIGIN`. Browser cookie lifetimes are derived from the signed tokens' `exp` claims, so they never outlive `ACCESS_TOKEN_EXPIRY` or `REFRESH_TOKEN_EXPIRY`.
- Because the Vercel frontend and Render API are on different sites, production cookies use `SameSite=None; Secure`. Local development uses `SameSite=Lax` over HTTP. This is selected from `NODE_ENV` (Render sets it to `production`) and can be overridden with `AUTH_COOKIE_SAME_SITE` / `AUTH_COOKIE_SECURE`.
- The Axios client retries a request once through `/users/refresh` after a `401`, so the short-lived access token expires without logging the user out. Concurrent retries share a single refresh request.
- On startup, the frontend keeps the app in a loading state while it calls `/api/auth/me`. If the access token has expired, the Axios interceptor refreshes the session and retries the request. Login and registration routes redirect an already-authenticated user to the app instead of showing the forms again.

### Awards

TMDB has no awards database. The project queries Wikidata for awards (`P166`) and nominations (`P1411`), groups them by name and year, and caches results for 24 hours. If the lookup fails or no identifier exists, the API returns an explicit unavailable response instead of inventing award data.

### Avatar pipeline

1. The profile page validates file type (JPEG, PNG or WebP) and size (5 MB maximum).
2. The user crops the image in the browser before upload.
3. Multer stores the file in memory and validates it again on the server.
4. Cloudinary receives the buffer, generates a 500×500 face-focused fill with automatic quality and format, and returns a secure URL.
5. The user document stores both the URL and the Cloudinary public ID.

### Frontend state

- `AuthProvider` restores the session from `/api/auth/me` before rendering the app, exposes login, logout and refresh-user helpers, and clears local state only when the refresh token is genuinely invalid or expired. Temporary network or server failures show a retry state instead of redirecting to login.
- `FavouritesProvider` preloads the user's favourite keys, applies optimistic updates and rolls them back on failure.
- `ToastProvider` renders accessible notifications for success, error and info events.
- Route-level pages handle their own loading, error, retry and empty states, with skeletons shown while data is in flight.

## Available Scripts

### Backend (`Backend/`)

| Command | Description |
| --- | --- |
| `npm run dev` | Start the API with Nodemon and reload on changes |
| `npm start` | Start the API with Node |

### Frontend (`Frontend/`)

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create a production build in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint over the frontend source |

## Deployment

### Backend

1. Deploy `Backend/` to a Node host such as Render, Railway or Fly.io.
2. Set every required environment variable, including `CORS_ORIGIN` pointing at the deployed frontend origin.
3. Use `npm start` as the start command. There is no build step.
4. Allow your host's IP addresses in the MongoDB Atlas network settings and use a dedicated database user.
5. Serve over HTTPS so `secure` auth cookies are accepted. Render sets `NODE_ENV=production`, which enables `SameSite=None; Secure` for the cross-site Vercel frontend. On other hosts, set `NODE_ENV=production` yourself or set `AUTH_COOKIE_SAME_SITE=none` and `AUTH_COOKIE_SECURE=true`.

### Frontend

1. Set `VITE_API_BASE_URL` to the public API URL **before** running `npm run build`.
2. Run `npm run build` and deploy the generated `dist/` directory to Vercel, Netlify, Cloudflare Pages or any static host.
3. Configure an SPA fallback that rewrites unknown paths to `index.html` so React Router deep links work.
4. Update `CORS_ORIGIN` on the backend to the final frontend domain.

## Known Limitations and Ideas

- There are no automated tests yet; the project is currently verified manually.
- Watch history endpoints exist on the backend, but the frontend does not yet expose a watch-history or continue-watching screen.
- Awards coverage depends on how completely a person is represented on Wikidata.
- TMDB pages are capped at 500, which limits how deep catalogue pagination can go.
- Possible next steps: tests for the API and critical UI flows, a watch-history UI, user ratings or reviews, and a richer genre/collection explorer.

## Acknowledgements

- Movie, TV and people metadata, posters and backdrops come from [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB.
- Awards and nominations are sourced from [Wikidata](https://www.wikidata.org/).
- Profile pictures are hosted by [Cloudinary](https://cloudinary.com/).
- The interface is built with [React](https://react.dev/), [Vite](https://vite.dev/) and [React Router](https://reactrouter.com/), with [Tailwind CSS](https://tailwindcss.com/) 4 configured in the Vite toolchain.
- The API runs on [Express](https://expressjs.com/) and stores user data in [MongoDB Atlas](https://www.mongodb.com/atlas).

## License

The backend package declares the **ISC** license. See `Backend/package.json`. Add a `LICENSE` file if you intend to distribute the project under a different license.
