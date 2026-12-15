# InternTrack Project Status

This file is the shared source of truth across AI tools (Antigravity, Claude, ChatGPT). It records only verified facts, executed commands, and actual outputs.

## Session Summary

- **Date and time:** 2026-12-16 04:05 IST
- **AI tool used:** Antigravity (Gemini 4 Hydrogen (High)) — continuing from C03 checkpoint `18208ea`
- **Current milestone:** M5 — Authentication and User Data Isolation (implemented, verified, and checkpointed locally)

## Environment & Prerequisites Observed

- **OS:** Windows 11 x64
- **VS Code:** `1.151.0` (commit `b0a88f1ae0e77a6c2f8c67a67ff4f514ab307a97`)
- **Code0:** `2.3.2` (`frigga.code0`)
- **Node.js:** `26.12.1`
- **npm:** `11.19.1`
- **Git:** `2.56.1.windows.2`
- **MongoDB:** MongoDB Community Server 9.0, Windows service `MongoDB` `Running`, `127.0.0.1:27017` open.
- **Configuration:** `server/.env` updated locally with a random `JWT_SECRET` (gitignored; never committed or logged).
- **Git status:** Clean working tree after M5 checkpoint commit; `server/.env`, `node_modules/`, and `client/dist/` confirmed ignored. No remote configured; nothing pushed.

## Completed Functionality

### Milestones 1–4 + Code0 C01–C03 (verified)
- CRUD, status filtering, `<dialog>` delete confirmation, duplicate detection + concurrency guard, optional `assessmentDueDate` with timezone-safe in-app reminders, Dashboard summary/charts, secure Excel-compatible CSV export, and C03 reload/race/204 hardening.

### Milestone 5 (implemented & verified)
- **Backend authentication & security:**
  - `server/models/User.js`: Name, normalized unique `email`, bcrypt `passwordHash` (`select: false` + `toJSON` strip), timestamps.
  - `server/validation.js`: `validateRegister` (name 1–80, normalized email, password 8 chars to 72 UTF-8 bytes) and `validateLogin`.
  - `server/middleware/auth.js`: `HttpOnly` + `SameSite=Lax` JWT cookie (`interntrack_token`), double-submit CSRF cookie (`interntrack_csrf`) + `X-CSRF-Token` `timingSafeEqual` verification (`requireCsrf` -> `403`), `requireAuth` (`401` on missing/invalid/expired tokens), and `getJwtSecret()` requiring env config (no hardcoded secret).
  - `server/middleware/rateLimit.js`: Fixed-window per-IP rate limiter (`429` + `Retry-After`) applied to auth routes.
  - `server/routes/auth.js`: `POST /api/auth/register`, `POST /api/auth/login` (generic `401` invalid credentials), `POST /api/auth/logout` (CSRF-checked when authenticated), and `GET /api/auth/me`.
- **User data isolation & legacy migration:**
  - `server/models/Application.js`: Added required `userId` (`ObjectId` ref `User`), updated partial unique index to `{ userId: 1, companyNormalized: 1, roleNormalized: 1, appliedDate: 1 }` (`unique_user_normalized_application`), and updated `ensureApplicationIndexes()` to drop the old M3 global index while preserving unowned legacy records safely without deletion or arbitrary auto-assignment.
  - `server/routes/applications.js`: Protected all routes with `requireAuth` + `requireCsrf`; scoped every query/mutation to `req.user._id` (`404` on cross-user access).
  - `server/scripts/migrate-legacy-owner.js`: Explicit dry-run/apply CLI migration script to assign legacy unowned records to a specified user while skipping duplicates safely.
- **Frontend authentication & session isolation:**
  - `client/src/api.js`: Added auth API wrappers (`getCurrentUser`, `registerUser`, `loginUser`, `logoutUser`), automatic `X-CSRF-Token` header attachment, `same-origin` credentials, and `error.status` propagation.
  - `client/src/AuthPanel.jsx`: Responsive Sign in / Create account card matching InternTrack styling, with password visibility toggle, client/server field validation, loading states, and accessible error alerts.
  - `client/src/App.jsx`: Restores session via `GET /api/auth/me`, renders user name and Logout button in header, clears all cached application/dashboard state on logout/401/user switch, increments `sessionEpochRef` + `loadSeqRef` and aborts pending fetches so prior-session requests cannot leak into another user's view, and preserves all C03 fixes.

## Files Changed in This Session

- Updated `server/package.json` & `server/package-lock.json` (added `bcryptjs`, `jsonwebtoken`)
- Updated `server/.env.example` (and configured `JWT_SECRET` in local gitignored `server/.env`)
- Created `server/models/User.js`
- Created `server/middleware/auth.js`
- Created `server/middleware/rateLimit.js`
- Created `server/routes/auth.js`
- Created `server/scripts/migrate-legacy-owner.js`
- Updated `server/validation.js`
- Updated `server/models/Application.js`
- Updated `server/routes/applications.js`
- Updated `server/app.js`
- Updated `server/index.js`
- Updated `server/tests/validation.test.js`
- Updated `server/tests/api.test.js`
- Created `client/src/AuthPanel.jsx`
- Updated `client/src/api.js`
- Updated `client/src/App.jsx`
- Updated `client/src/styles.css`
- Updated `client/tests/api.test.js`
- Updated `client/tests/workflow.test.js`
- Updated `README.md`
- Updated `docs/TESTING.md`
- Updated `PROJECT_STATUS.md`

## Commands Executed & Actual Test Results

- **Automated agent verification (Antigravity):**
  1. `cd server; npm.cmd test` -> **15 passed, 0 failed** (`tests/validation.test.js`, 129.6ms)
  2. `cd server; npm.cmd run test:api` (outside sandbox against isolated `interntrack_test_...` DB) -> **13 passed, 0 failed** (`tests/api.test.js`, 2229.6ms)
  3. `cd client; npm.cmd test` -> **18 passed, 0 failed** (`tests/api.test.js` 5, `tests/csv.test.js` 4, `tests/dashboard.test.js` 2, `tests/reminders.test.js` 3, `tests/workflow.test.js` 4; 2693.7ms)
  4. `cd client; npm.cmd run build` -> **Build succeeded** (`vite v7.3.8`, 35 modules, 867ms)
  5. Live dev server probe (`GET http://127.0.0.1:5173/api/auth/me`) -> Returned `401` (M5 active on running servers).
- **Personal verification (Rangan Saha):**
  - Completed Code0 `2.3.2` activities `C01`, `C02`, and `C03` in earlier sessions (preserved intact; no new Code0 activities claimed here).
  - Interactive Chrome click-through (`W01`–`W12` + M5 auth/isolation visual check) and real screenshots remain **Not run** (pending personal Chrome testing).

## Known Bugs and Limitations

- Rate limiter is in-memory per process (resets on server restart).
- Stateless JWTs remain valid until expiry if captured externally before logout (mitigated by `HttpOnly`, `SameSite=Lax`, CSRF protection, and cookie clearing on logout), and no email verification / password reset flow is included.
- Interactive Chrome walkthrough and screenshots remain pending personal execution.

## Code0 Activities Completed

- **3 of 3–5 completed (preserved):** `C01` (validation), `C02` (API/error handling), `C03` (React reload, race, and 204 handling).
- **Remaining:** `C04` (persistence test review) + Reflection in `docs/CODE0_LOG.md`.

## Remaining Tasks

- Personal Chrome walkthrough of M5 (register two fictional users, verify dashboard/table/CSV isolation, logout, session restore on reload, capture screenshots under `docs/screenshots/`).
- Complete Code0 `C04` and Reflection in `docs/CODE0_LOG.md`.
- **Milestone 6:** Final regression run, documentation & walkthrough polish, screenshots, and interview demonstration preparation.

## Exact Next Action

1. Open `http://127.0.0.1:5173` in Chrome to personally test registration, login, password visibility toggle, cross-user isolation, and logout.
2. Complete Code0 activity **C04** in VS Code, and then proceed to **Milestone 6** (final regression, screenshots, and submission prep).
