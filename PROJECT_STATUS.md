# InternTrack Project Status

This file is the shared source of truth across AI tools (Antigravity, Claude, ChatGPT). It records only verified facts, executed commands, and actual outputs.

## Session Summary

- **Date and time:** 2026-12-16 02:38 IST
- **AI tool used:** Code0 `2.3.2` (`frigga.code0` in VS Code `1.151.0` for C01/C02) + Antigravity (Gemini 4 Hydrogen (High)) for verification, M3 implementation, regression tests, docs, and local Git checkpoints
- **Current milestone:** M3 — Duplicate detection and assessment reminders (implemented, verified, and checkpointed locally)

## Environment & Prerequisites Observed

- **OS:** Windows 11 x64
- **VS Code:** `1.151.0` (commit `b0a88f1ae0e77a6c2f8c67a67ff4f514ab307a97`)
- **Code0:** `2.3.2` (`frigga.code0`)
- **Node.js:** `26.12.1`
- **npm:** `11.19.1`
- **Git:** `2.56.1.windows.2`
- **MongoDB:** MongoDB Community Server 9.0 (`C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe`), Windows service `MongoDB` `Running`, `127.0.0.1:27017` open.
- **Running dev servers:** Backend (`http://127.0.0.1:5000`) and Frontend (`http://127.0.0.1:5173`) running locally with M3 active.
- **Git status:** Local repository initialized with checkpoint commits; `server/.env`, `node_modules/`, and `client/dist/` confirmed ignored. No remote configured; nothing pushed.

## Completed Functionality

### Milestones 1 & 2 (verified)
- Full MERN CRUD (`GET` with `?status=` filter, `POST`, `PATCH` partial updates, `DELETE` with ObjectId `400`/`404`) and React UI (`Edit` mode, `<dialog>` delete confirmation, status filter).

### Code0 C02 Independent Verification & Fix
- **Refuted:** Code0's contradictory claim that `POST {}` passes validation (`201`) and Code0's proposal to reject unchanged valid `PATCH` values (`400`). Confirmed `POST {}` returns `400` with 4 field errors, `PATCH {}` returns `400`, unchanged valid `PATCH` returns `200`, and `POST >16kb` returns `413`.
- **Fixed:** Verified that `mongoose.disconnect()` with `bufferCommands: false` threw `MongoNotConnectedError` (`500`) instead of `503`. Added `MongoNotConnectedError` and `MongoNetworkTimeoutError` to `DB_UNAVAILABLE_ERRORS` in `server/app.js`.

### Milestone 3 (implemented & verified)
- **Duplicate detection:**
  - `normalizeText()` in `server/validation.js` trims whitespace, collapses repeated internal spaces, and lowercases `company` and `role`.
  - `server/models/Application.js` adds `companyNormalized`, `roleNormalized`, a partial unique index `unique_normalized_application` on `(companyNormalized, roleNormalized, appliedDate)`, and `ensureApplicationIndexes()` to backfill non-conflicting legacy records while preserving any pre-existing duplicates safely without deletion.
  - `POST` and `PATCH` in `server/routes/applications.js` check for normalized duplicates (including unmigrated legacy rows) and return `409 Conflict` with a user-friendly message; `server/app.js` also maps MongoDB `E11000` (`err.code === 11000`) to `409` for concurrent requests.
- **Assessment reminders:**
  - Optional `assessmentDueDate` (`YYYY-MM-DD` string or `null`) validated on the server and clearable via `PATCH` (`""` or `null`).
  - `client/src/reminders.js` computes local calendar-date differences without UTC drift and classifies active applications (`Applied`, `Assessment`, `Interview`) as **Overdue**, **Due today**, or **Upcoming** (and **Closed** for `Offer`/`Rejected`).
  - `client/src/App.jsx` & `client/src/styles.css` add optional deadline input, `Clear` button, in-app Assessment Reminders summary panel, and table deadline badges (in-app only, no background notifications).

## Files Changed in This Session

- `server/validation.js`
- `server/models/Application.js`
- `server/routes/applications.js`
- `server/app.js`
- `server/index.js`
- `server/tests/validation.test.js`
- `server/tests/api.test.js`
- `client/package.json`
- `client/src/reminders.js`
- `client/src/App.jsx`
- `client/src/styles.css`
- `client/tests/reminders.test.js`
- `client/tests/workflow.test.js`
- `README.md`
- `docs/CODE0_LOG.md`
- `docs/TESTING.md`
- `PROJECT_STATUS.md`

## Commands Executed & Actual Test Results

- **Automated agent verification (Antigravity):**
  1. `cd server; npm.cmd test` -> **13 passed, 0 failed** (`tests/validation.test.js`, 139.5ms)
  2. `cd server; npm.cmd run test:api` (outside sandbox against isolated `interntrack_test_...` DB) -> **14 passed, 0 failed** (`tests/api.test.js`, 1460.7ms; includes duplicate `409`, concurrent `POST` race `201`+`409`, legacy duplicate preservation, `assessmentDueDate` set/clear, `413` oversized JSON, `MongoNotConnectedError` -> `503`, and `MongooseServerSelectionError` check)
  3. `cd client; npm.cmd test` -> **7 passed, 0 failed** (`tests/api.test.js`, `tests/reminders.test.js`, `tests/workflow.test.js`, 2274.7ms)
  4. `cd client; npm.cmd run build` -> **Build succeeded** (`vite v7.3.8`, 31 modules, 824ms)
  5. Live M3 Vite proxy check (`http://127.0.0.1:5173/api/applications`) -> `POST` with `assessmentDueDate` `201`, duplicate `POST` `409`, test record deleted cleanly.
- **Personal verification (Rangan Saha):**
  - Ran Code0 `2.3.2` activities `C01` and `C02` in VS Code `1.151.0` and captured exact environment versions.
  - Interactive Chrome UI click-through (`W01`–`W12` and M2/M3 browser checks) remains **Not run** (pending personal Chrome check).

## Known Bugs and Limitations

- **Remaining planned milestones:** Dashboard charts & CSV export (M4), optional authentication/user isolation only if time permits (M5), final regression, screenshots & demo prep (M6).
- `STATUSES` is duplicated in `server/validation.js` and `client/src/App.jsx`.
- Reminders are in-app indicators only (no background/email/push notifications).
- Interactive Chrome walkthrough (`W01`–`W12`) and screenshots remain pending personal execution.

## Code0 Activities Completed

- **2 of 3–5 completed:**
  - **C01:** Validation review & adapted edge-case unit tests (`server/tests/validation.test.js`).
  - **C02:** Routes, model & error handling review (`server/app.js` `503` fix + `413`/outage tests).
- **Remaining:** 1–3 more Code0 activities (`C03`, `C04`, and/or M3/M4 feature review).

## Remaining Tasks

- **Personal check:** Open `http://127.0.0.1:5173` in Chrome and test M1–M3 workflows visually (create, duplicate `409`, assessment reminder badges, edit/clear deadline, filter, delete confirmation).
- **M4:** Implement dashboard status summary charts and CSV export (with proper quoting and spreadsheet formula-injection protection).
- **M5 (time permitting):** Authentication & per-user data isolation.
- **M6:** Complete Code0 C03–C04, full regression testing, real screenshots, final docs, and interview demo prep.

## Exact Next Action

1. Visually test the M3 UI at `http://127.0.0.1:5173` in Chrome.
2. Tell me when you're ready to start **Milestone 4** (dashboard charts and CSV export) and/or run Code0 activity **C03**.
