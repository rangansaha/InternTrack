# InternTrack Project Status

This file is the shared source of truth across AI tools (Antigravity, Claude, ChatGPT). It records only verified facts, executed commands, and actual outputs.

## Session Summary

- **Date and time:** 2026-12-16 02:50 IST
- **AI tool used:** Antigravity (Gemini 4 Hydrogen (High)) — continuing from M3 + Code0 C01/C02 checkpoint
- **Current milestone:** M4 — Dashboard, CSV export, and duplicate-detection hardening (implemented, tested, and checkpointed locally)

## Environment & Prerequisites Observed

- **OS:** Windows 11 x64
- **VS Code:** `1.151.0` (commit `b0a88f1ae0e77a6c2f8c67a67ff4f514ab307a97`)
- **Code0:** `2.3.2` (`frigga.code0`)
- **Node.js:** `26.12.1`
- **npm:** `11.19.1`
- **Git:** `2.56.1.windows.2`
- **MongoDB:** MongoDB Community Server 9.0, Windows service `MongoDB` `Running`, `127.0.0.1:27017` open.
- **Git status:** Clean working tree after M4 local checkpoint commit; `server/.env`, `node_modules/`, and `client/dist/` confirmed ignored. No remote configured; nothing pushed.

## Completed Functionality

### Milestones 1–3 (verified)
- Full MERN CRUD, status filtering, `<dialog>` delete confirmation, normalized duplicate detection (`409` + partial unique index + concurrency guard + safe legacy duplicate handling), and optional `assessmentDueDate` with timezone-safe in-app reminders.

### Milestone 4 (implemented & verified)
- **Duplicate detection review & fix ([server/routes/applications.js](server/routes/applications.js)):**
  - Confirmed preserved legacy duplicate records cannot bypass `POST` or identity-changing `PATCH` checks (`409`).
  - Fixed subtle `PATCH` edge case: editing `status` or `assessmentDueDate` on a preserved legacy duplicate (without changing normalized `company` + `role` + `appliedDate`) now succeeds (`200`) instead of hitting `409`/`E11000`, and automatically backfills its unique index fields once a conflicting legacy partner is deleted.
  - Documented intentional policy in `README.md`: repeat applications to the same company & role on *different* `appliedDate`s are allowed.
- **Dashboard ([client/src/dashboard.js](client/src/dashboard.js), [client/src/Dashboard.jsx](client/src/Dashboard.jsx)):**
  - Displays Total, Applied, Assessment, Interview, Offer, Rejected, Upcoming & Overdue assessment counts (plus due-today count), Offer rate (`Offers / Total applications × 100`), Status Distribution bar chart, and chronological Activity Over Time SVG chart.
  - Chose lightweight accessible SVG/CSS charts over Recharts to maintain React 19 compatibility and avoid unnecessary dependencies.
  - Fetches `allApplications` alongside table-filtered `applications` in [client/src/App.jsx](client/src/App.jsx) so dashboard metrics and CSV export always reflect **all** applications regardless of the table's active status filter.
  - Handles empty datasets gracefully without fabricated statistics.
- **CSV Export ([client/src/csv.js](client/src/csv.js)):**
  - Exports all applications (`Company`, `Role`, `Status`, `Application Date`, `Assessment Deadline`), excluding `_id` and internal normalized keys.
  - Prepends UTF-8 BOM (`\uFEFF`) with `\r\n` endings for Microsoft Excel compatibility, escapes commas/quotes/newlines per RFC 4180, neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`, and leading spaces before triggers), and generates `interntrack-applications-YYYY-MM-DD.csv` using local calendar date.

## Files Changed in This Session

- Updated `server/routes/applications.js`
- Updated `server/tests/api.test.js`
- Created `client/src/dashboard.js`
- Created `client/src/Dashboard.jsx`
- Created `client/src/csv.js`
- Updated `client/src/App.jsx`
- Updated `client/src/styles.css`
- Created `client/tests/dashboard.test.js`
- Created `client/tests/csv.test.js`
- Updated `client/tests/workflow.test.js`
- Updated `client/package.json`
- Updated `README.md`
- Updated `docs/TESTING.md`
- Updated `PROJECT_STATUS.md`

## Commands Executed & Actual Test Results

- **Automated agent verification (Antigravity):**
  1. `cd server; npm.cmd test` -> **13 passed, 0 failed** (`tests/validation.test.js`, 126.4ms)
  2. `cd server; npm.cmd run test:api` (outside sandbox against isolated `interntrack_test_...` DB) -> **14 passed, 0 failed** (`tests/api.test.js`, 1478.1ms)
  3. `cd client; npm.cmd test` -> **13 passed, 0 failed** (`tests/api.test.js`, `tests/csv.test.js`, `tests/dashboard.test.js`, `tests/reminders.test.js`, `tests/workflow.test.js`, 2209.1ms)
  4. `cd client; npm.cmd run build` -> **Build succeeded** (`vite v7.3.8`, 34 modules, 869ms)
- **Personal verification (Rangan Saha):**
  - Completed Code0 `2.3.2` activities `C01` and `C02` in earlier sessions.
  - Interactive Chrome click-through (`W01`–`W12` and M2–M4 visual checks) and screenshots remain **Not run** (pending personal Chrome testing).

## Known Bugs and Limitations

- **Remaining planned milestones:** Optional authentication/user isolation (M5, only if sufficient time remains), remaining Code0 activities (`C03`, `C04`), final regression check, screenshots, and demo prep (M6).
- `STATUSES` is defined in `server/validation.js`, `client/src/App.jsx`, and `client/src/dashboard.js` (`DASHBOARD_STATUSES`).
- Activity Over Time chart displays up to the latest 10 application dates chronologically.
- Reminders are in-app indicators only (no background/email/push notifications).

## Code0 Activities Completed

- **2 of 3–5 completed:** `C01` (validation review) and `C02` (routes, model & error handling review).
- **Remaining:** `C03` and `C04` (or M4/M5 feature review) in VS Code (`frigga.code0`).

## Remaining Tasks

- **Personal Chrome check:** Open `http://127.0.0.1:5173` in Chrome to verify Dashboard cards/charts, CSV download in Excel/text editor, filter independence, duplicate `409`, and assessment reminders.
- **Code0 C03–C04:** Complete 1–3 more genuine Code0 activities and record in `docs/CODE0_LOG.md`.
- **M5 (optional, time permitting) or M6:** Decide whether to add JWT/session auth + user scoping (M5) or proceed straight to M6 final regression testing, screenshots, and interview prep.

## Exact Next Action

1. Test the M4 UI visually at `http://127.0.0.1:5173` in Chrome and test opening an exported CSV file.
2. Complete Code0 activity **C03** (reviewing `client/src/App.jsx` & `api.js`, or Dashboard/CSV export) and share its response when ready, or tell me whether to implement **M5** (auth) vs go straight to **M6** (final polish & screenshots).
