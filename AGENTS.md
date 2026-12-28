# AGENTS.md

Project rules and conventions for `ArknightProject` repository (Goyfield.moe).

## Repository Layout

- `arknights-tracker/` - SvelteKit 2 + Svelte 5 + Tailwind CSS 3 + TypeScript frontend (Firebase Auth, Firestore, Analytics).
- `goyfield-backend/` - Express 5 + TypeScript + Prisma 5 + PostgreSQL backend.
- `docker-compose.yml` - Local and production container stack (`db`, `backend`, `frontend`).
- `.github/workflows/publish-docker.yml` - GHCR image builds, Cosign keyless signing by digest, and VPS deploy.

## Core Principles

- Read relevant files, callers, and existing utilities before editing.
- Make the smallest change that fully solves the task; avoid unsolicited abstractions, wrappers, or new dependencies.
- Do not leave comments in code.
- Never revert, overwrite, or include unrelated user changes.
- Verify changes with CLI checks and tests; do not use a browser to test.

## Frontend (`arknights-tracker`)

### Structure and Reuse
- Reuse existing helpers before writing new ones:
  - Utilities: `src/lib/utils/`
  - Domain logic and parsers: `src/lib/classes/`
  - API clients: `src/lib/api/`
  - Stores: `src/lib/stores/`
  - Shared UI components: `src/lib/components/`
- Read API and audio base URLs from `config.API_BASE` and `config.AUDIO_BASE` in `src/lib/config.ts`; do not hardcode backend or CDN URLs.

### Theming and Typography
- Support all three themes defined in `src/app.css`: light (`:root`), dark (`.dark`), and OLED (`.oled`).
- Prefer semantic Tailwind tokens from `tailwind.config.js` (`canvas`, `surface`, `surface-alt`, `surface-muted`, `surface-deep`, `surface-input`, `surface-control`, `surface-header`, `surface-hover`, `track`, `primary`, `secondary`, `muted`, `subtle`, `line`, `line-subtle`, `line-dim`, `line-strong`, `accent`) over hardcoded colors.
- Use `.font-sdk` for display headings and `.font-nums` for tabular numeric values.

### Localization (i18n)
- Full locales: `src/lib/locales/*.json` (14 files).
- UI-only locales: `src/lib/uiLocales/*.json` (7 files).
- Never hardcode user-facing text in components.
- Never write fallback expressions like `$t("key") || "Fallback text"`.
- Check for an existing matching key before adding a new one.
- Add new keys at minimum to `en.json` and `ru.json`; when updating all locales, include `src/lib/uiLocales/*.json` as well.

### Security and CSP
- Security headers and CSP are configured in `src/hooks.server.ts`.
- Keep `img-src`, `media-src`, `connect-src`, `script-src`, and `frame-src` on explicit allowlists (no broad `https:`/`http:`/`ws:` wildcards in production).
- Runtime origins from `PUBLIC_API_BASE`, `PUBLIC_AUDIO_BASE`, `VITE_API_BASE`, and `VITE_AUDIO_BASE` are added dynamically in `hooks.server.ts`.
- When introducing a new external domain, add it to `src/hooks.server.ts` and document it in root `README.md`.

## Backend (`goyfield-backend`)

- Follow the existing layout: `src/api/{routes,controllers,middleware,contracts,cache}`, `src/services/`, `src/models/`, `src/staticModels/`, `src/database/`, `src/errors/`, `src/utils/`.
- Use TypeScript path aliases from `tsconfig.json` (`@api/*`, `@services/*`, `@models/*`, `@staticModels/*`, `@database/*`, `@errors/*`, `@utils/*`, `@static/*`, `@generated/*`, `@/*`).
- Keep `goyfield-backend/API.md` and `goyfield-backend\api.json` updated when adding or changing endpoints or response contracts.
- Prisma schema lives at `prisma/v2/schema.prisma`.
- Never commit `.env*`, `static/banwords/banned_words.txt`, or `static/banroots/banned_roots.txt`.

## Docker and CI/CD

- Pin GitHub Actions in `.github/workflows/` to full commit SHAs.
- Preserve container hardening in `docker-compose.yml` (`cap_drop: ALL`, `no-new-privileges`, `pids_limit`, `127.0.0.1` port bindings).
- Keep `${BACKEND_IMAGE:-...}` and `${FRONTEND_IMAGE:-...}` in `docker-compose.yml` so production deploys use verified `@sha256:...` digests from Cosign while local runs default to `:latest`.

## Verification

- Frontend typecheck: `npm run check` (inside `arknights-tracker/`)
- Frontend tests: `npm test` (runs `node test/run-all.mjs`, assert-based suites in `arknights-tracker/test/`)
- Frontend full check: `npm run verify` (`npm run check && npm test`)
- Backend typecheck and build: `npm run build` (inside `goyfield-backend/`)
- Add or update a focused assert check in `arknights-tracker/test/` for non-trivial frontend logic changes.
