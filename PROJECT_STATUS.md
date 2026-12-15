# InternTrack Project Status

This file is the shared source of truth across AI tools (Antigravity, Claude, ChatGPT). It records only verified facts, executed commands, and actual outputs.

## Session Summary

- **Date and time:** 2026-12-16 04:20 IST
- **AI tool used:** Code0 `2.3.2` (`frigga.code0` in VS Code `1.151.0` for C04) + Antigravity (Gemini 4 Hydrogen (High)) for C04 verification, M6 audit, docs, and final local checkpoint
- **Current milestone:** M6 — Final security/code audit, C04 verification, documentation, and submission readiness

## Environment & Prerequisites Observed

- **OS:** Windows 11 x64
- **VS Code:** `1.151.0` (commit `b0a88f1ae0e77a6c2f8c67a67ff4f514ab307a97`)
- **Code0:** `2.3.2` (`frigga.code0`)
- **Node.js:** `26.12.1`
- **npm:** `11.19.1`
- **Git:** `2.56.1.windows.2`
- **MongoDB:** MongoDB Community Server 9.0, Windows service `MongoDB` `Running`, `127.0.0.1:27017` open.
- **Git & Secrets Hygiene:** `server/.env`, `server/node_modules/`, `client/node_modules/`, and `client/dist/` confirmed ignored (`!!`); `server/package-lock.json` and `client/package-lock.json` tracked; `server/.env.example` contains placeholders only. No remote configured; nothing pushed.

## Completed Functionality (Milestones 1–6)

- **M1–M2:** Express 5 + Mongoose 8 CRUD API (`GET` with `?status=`, `POST`, `PATCH` partial updates, `DELETE`), strict validation, `<dialog>` delete confirmation, and React UI.
- **M3:** Per-user normalized duplicate detection (`409` + partial unique index + concurrency protection + safe legacy preservation) and optional `assessmentDueDate` with timezone-safe in-app reminders (`Overdue`, `Due today`, `Upcoming`, `Closed`).
- **M4:** Filter-independent Dashboard metrics, offer rate (`Offers / Total applications × 100`), lightweight accessible SVG/CSS charts, and Excel-compatible UTF-8 BOM CSV export with RFC 4180 escaping and formula-injection neutralization.
- **M5:** `bcryptjs` (8–72 UTF-8 byte passwords) + `HttpOnly` `SameSite=Lax` JWT cookies, double-submit `X-CSRF-Token` verification (`403`), auth rate limiting (`429`), user-scoped queries (`404` cross-user isolation), explicit legacy migration CLI (`server/scripts/migrate-legacy-owner.js`), and React session restoration + logout cleanup + stale-request isolation.
- **M6 Audit & C04 Verification:**
  - Independently refuted all 3 Code0 C04 claims (kept `X-CSRF-Token` custom header for SPA `fetch`, kept `SameSite=Lax` + production `Secure` cookie logic, and kept status-free per-user unique index) and added explicit API tests for each.
  - Compared M4/C03 vs M5 test suites and restored full regression assertions in `server/tests/api.test.js`.
  - Created `docs/MANUAL_TEST_CHECKLIST.md` (with screenshot instructions) and `docs/INTERVIEW_GUIDE.md` (30 interview Q&As + 3-minute live demo script).

## Files Changed in This Session

- Updated `server/tests/api.test.js`
- Updated `docs/CODE0_LOG.md`
- Updated `docs/TESTING.md`
- Created `docs/MANUAL_TEST_CHECKLIST.md`
- Created `docs/INTERVIEW_GUIDE.md`
- Updated `README.md`
- Updated `PROJECT_STATUS.md`

## Commands Executed & Actual Test Results

- **Automated agent verification (Antigravity):**
  1. `cd server; npm.cmd test` -> **15 passed, 0 failed** (`tests/validation.test.js`, 131.4ms)
  2. `cd server; npm.cmd run test:api` (outside sandbox against isolated `interntrack_test_...` DB) -> **13 passed, 0 failed** (`tests/api.test.js`, 2375.2ms)
  3. `cd client; npm.cmd test` -> **18 passed, 0 failed** (`tests/api.test.js` 5, `tests/csv.test.js` 4, `tests/dashboard.test.js` 2, `tests/reminders.test.js` 3, `tests/workflow.test.js` 4; 2483.1ms)
  4. `cd client; npm.cmd run build` -> **Build succeeded** (`vite v7.3.8`, 35 modules, 876ms)
  5. `npm.cmd audit` (without `--force`):
     - `client`: **0 vulnerabilities**.
     - `server`: **2 critical advisories** on `mongodb` driver (`GHSA-qmhq-mh7j-xr7c`, `GHSA-77w5-j825-v4qm`, `GHSA-c5cf-gf4q-92vj`) via `mongoose@8.24.15` (fix requires breaking upgrade to `mongoose@9.13.6`, deferred and documented).
- **Personal verification (Rangan Saha):**
  - Completed Code0 `2.3.2` activities `C01`–`C04` in VS Code `1.151.0` (all 4 genuine activities + reflection logged in `docs/CODE0_LOG.md`).
  - Personal Chrome walkthrough (`docs/MANUAL_TEST_CHECKLIST.md`), real screenshots (`docs/screenshots/`), GitHub push, and assessment submission remain **pending personal execution by candidate**.

## Known Bugs and Limitations

- `server` `npm audit` reports 2 critical advisories on transitive `mongodb` driver requiring breaking upgrade to `mongoose@9.13.6` (documented in `README.md` and `docs/TESTING.md`).
- In-memory rate limiter resets on server restart; no email verification, password reset, pagination, or server-side token revocation list.
- Chrome interactive walkthrough and screenshots remain pending personal execution.

## Code0 Activities Completed

- **4 of 3–5 completed:** `C01` (validation), `C02` (routes/error handling), `C03` (React reload, race, 204), `C04` (CSRF, JWT cookies, duplicate key review), plus full Reflection in `docs/CODE0_LOG.md`.

## Remaining Tasks (Candidate Manual Actions)

1. Run through `docs/MANUAL_TEST_CHECKLIST.md` in Chrome at `http://127.0.0.1:5173` using fictional records only.
2. Capture sanitized screenshots in `docs/screenshots/` (`application-dashboard.png`, `auth-screen.png`, `duplicate-and-reminders.png`) and commit them locally.
3. Review `docs/INTERVIEW_GUIDE.md` and rehearse the 3-minute demo.
4. Create a public GitHub repository and submit the assessment link yourself before the deadline.

## Exact Next Action

Follow `docs/MANUAL_TEST_CHECKLIST.md` in Chrome to verify the live UI visually and capture your screenshots in `docs/screenshots/`, then push your clean repository to GitHub when you are ready to submit.
