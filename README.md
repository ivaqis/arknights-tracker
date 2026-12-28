# Goyfield.moe — Arknights Endfield Tracker

A pull tracker and database for Arknights: Endfield. 

**Website:** [goyfield.moe](https://goyfield.moe)

---

## Tech Stack

**Frontend (`/arknights-tracker`):**
- [SvelteKit](https://kit.svelte.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Firebase](https://firebase.google.com/) (Authentication, Firestore, Analytics)

**Backend (`/goyfield-backend`):**
- [Node.js](https://nodejs.org/) & [Express.js](https://expressjs.com/)
- [TypeScript](https://www.typescriptlang.org/)
- [Prisma ORM](https://www.prisma.io/)
- [PostgreSQL](https://www.postgresql.org/) (Database for storing statistics, users, and leaderboards)

---

## API Documentation

The backend API endpoints, parameters, and responses are documented in [`goyfield-backend/API.md`](goyfield-backend/API.md).

## External Domains & Services

**Frontend (browser requests, restricted by CSP in [`arknights-tracker/src/hooks.server.ts`](arknights-tracker/src/hooks.server.ts)):**
- `goyfield.moe`, `*.goyfield.moe` (plus `PUBLIC_API_BASE` / `PUBLIC_AUDIO_BASE`): backend API, user uploads, and audio files
- `fonts.googleapis.com`, `fonts.gstatic.com`: fonts for CJK, Thai, Arabic, and Georgian locales
- `goyfield-73.firebaseapp.com`, `*.googleapis.com`, `*.gstatic.com`, `accounts.google.com`, `apis.google.com`, `*.googleusercontent.com`: Google Sign-In, Firestore cloud sync, and account avatars
- `www.googletagmanager.com`, `*.google-analytics.com`, `*.analytics.google.com`: Google Analytics (only after accepting cookies)
- `cdn.opendfieldmap.org`: interactive map previews
- `*.skport.com`: game profile images and icons from SKPort
- `www.youtube.com`, `www.youtube-nocookie.com`, `i.ytimg.com`: embedded videos and thumbnails

**Backend (outbound requests from the server):**
- `ef-webview.gryphline.com`, plus `GRYPHLINE_AUTH_URL` and `SKPORT_BASE_DOMAIN` from `.env`: gacha history and game profile sync
- `www.googleapis.com`, `securetoken.google.com`, `www.youtube.com`: Firebase token verification and YouTube video info
- `api.sightengine.com`, `api.thehive.ai`: NSFW checks for uploaded images

---

# Installing locally

### Downloading the project
* Click the green `Code` button at the top of this page and select `Download ZIP`. Extract the downloaded archive to any convenient folder on your computer.

### Updating your local version
* Download the new ZIP file using the `Code -> Download ZIP` button, delete your old project folder, and extract the new one in its place. (Your local pulls will not be deleted, as they are saved in your browser's local storage).

## How to run the tracker locally

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) (version 20.19+ or 22.12+) installed on your computer. [PostgreSQL](https://www.postgresql.org/) is optional - without it, local pull import works out of the box, while global stats, profiles, and leaderboards are disabled.

### Method 1: Using the launch script (Windows only)
1. Open the downloaded project folder.
2. *(Optional)* Create `goyfield-backend/.env` based on `goyfield-backend/.env.example` if you want PostgreSQL features (global stats, profiles, leaderboards).
3. Double-click the launch script (`start.bat`).
4. It will automatically install the necessary modules, generate the Prisma client, start both servers, and open the site in your browser at `http://localhost:5173`.
*(Do not close the console window while using the site!)*

### Method 2: Manual launch

#### Step 1: Start the Backend
1. Open your command line.
2. Navigate to the backend folder using the `cd` command (replace with your actual path):
   ```bash
   cd path_to_your_folder/goyfield-backend
   ```
3. *(Optional)* Configure PostgreSQL and other environment variables by creating `.env` (refer to `.env.example`). Skip this and step 6 if you only want local pull import.
4. Install the required modules (you only need to do this once):
   ```bash
   npm install
   ```
5. Generate the Prisma client:
   ```bash
   npm run prisma:v2:generate
   ```
6. *(Optional, requires PostgreSQL)* Push the schema to PostgreSQL:
   ```bash
   npm run prisma:v2:migrate
   ```
7. Start the server:
   ```bash
   npm run dev
   ```
   *(Alternatively, run `npm run start:local` or build with `npm run build` and run `npm start`)*

#### Step 2: Start the Frontend
1. Open a second command line window.
2. Navigate to the frontend folder:
   ```bash
   cd path_to_your_folder/arknights-tracker
   ```
3. Install the website modules:
   ```bash
   npm install
   ```
4. Start the site in developer mode:
   ```bash
   npm run dev
   ```

#### Step 3: View the site
Now open your favorite browser and type the following into the address bar:
**`http://localhost:5173`**

When importing pulls, the site will automatically detect that you are running it locally and send the request to your own backend.

---

# Docker deployment

This repo uses Docker Compose to run PostgreSQL, the backend (`goyfield-backend`), and the frontend (`arknights-tracker`).

1. Copy `.env.example` to `.env` in the repository root and set the required values (`POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `ADMIN_SECRET`, `SIGN_SECRET`).
2. Start the stack:

```bash
docker compose up --build
```

## Database schema
Prisma schema is located at `goyfield-backend/prisma/v2/schema.prisma`.

Helper scripts (run inside `goyfield-backend`):
```bash
npm run prisma:v2:generate
npm run prisma:v2:migrate
```
*(Note: `prisma:v2:migrate` runs `prisma db push --accept-data-loss` to sync the schema directly.)*

## License

This project is licensed under the GNU Affero General Public License v3.0. See the [LICENSE](LICENSE) file for details.
