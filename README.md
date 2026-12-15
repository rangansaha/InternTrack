# InternTrack

A MERN application for students to manage internship applications, avoid duplicate entries, and track assessment deadlines in one place. All sample records are fictional; this is not an application-submission service.

## Features

Implemented through Milestone 4:
- **Create, edit, and delete applications:** Full CRUD with company, role, recruitment status (`Applied`, `Assessment`, `Interview`, `Offer`, `Rejected`), application date, and optional assessment deadline.
- **Delete confirmation:** Native modal `<dialog>` confirmation with safe `Cancel` focus and `Esc` support.
- **Status filtering:** Server-backed status filter (`GET /api/applications?status=...`) with contextual empty state.
- **Duplicate detection:** Normalizes `company` and `role` (trimmed, collapsed spaces, case-insensitive) + `appliedDate` across `POST` and `PATCH`, backed by a MongoDB partial unique index for concurrency safety (`409 Conflict`). Pre-existing legacy duplicates are preserved safely without deletion, cannot be duplicated further, and can still have their status or assessment deadline edited cleanly. **Intentional policy:** repeat applications to the same company and role on *different* `appliedDate`s are allowed (e.g., applying across separate hiring cycles).
- **In-app assessment reminders:** Optional `assessmentDueDate` with server-side calendar-date validation, clear/edit support, and timezone-safe local calendar-date indicators (**Overdue**, **Due today**, **Upcoming**, or **Closed** for `Offer`/`Rejected`). Reminders are in-app indicators only, not background/email notifications.
- **Dashboard & charts:** Displays total, per-status counts, upcoming and overdue assessment counts, offer rate (`Offers / Total applications × 100`), a Status Distribution chart, and a chronological Activity Over Time SVG chart. Dashboard metrics always reflect **all** saved applications regardless of the table's active status filter, and handle empty datasets without fabricated statistics.
- **CSV export:** Exports **all** applications (`Company`, `Role`, `Status`, `Application Date`, `Assessment Deadline`) with UTF-8 BOM for Microsoft Excel compatibility, RFC 4180 quoting for commas/quotes/newlines, formula-injection neutralization (`=`, `+`, `-`, `@`, tab, CR), a date-stamped filename (`interntrack-applications-YYYY-MM-DD.csv`), and no database IDs or internal normalized fields.
- **Validation & error handling:** Explicit field validation, `ObjectId` checks, `16kb` payload limit (`413`), malformed JSON (`400`), content-type enforcement (`415`), and DB outage handling (`503`) without leaking stack traces.

Planned, not yet implemented: optional authentication/per-user isolation (M5, if time permits) and final screenshots/regression polish (M6).

## Stack and architecture

React 19 + Vite 7 (frontend), Node.js + Express 5 (HTTP API), MongoDB + Mongoose 8 (database). Native `fetch`; lightweight custom SVG/CSS charts (chosen over Recharts to keep zero extra runtime dependencies and full React 19 compatibility); no state-management library. Plain JavaScript.

```text
React dashboard / form / reminders / table / CSV export (client/src/)
  -> fetch wrapper (client/src/api.js)
  -> Vite /api proxy (development and local preview)
  -> Express app / routes (server/app.js, server/routes/applications.js)
  -> explicit field validation & normalization (server/validation.js)
  -> Mongoose model & partial unique index (server/models/Application.js)
  -> MongoDB applications collection
  <- JSON response; React reloads all/filtered lists from API after mutations
```

`server/index.js` loads environment settings, connects to MongoDB, ensures normalized indexes via `ensureApplicationIndexes()` without deleting legacy duplicates, and then starts the HTTP listener. Separating `server/app.js` from `server/index.js` allows integration tests to run against ephemeral ports. Calendar dates (`appliedDate`, `assessmentDueDate`) are stored as `YYYY-MM-DD` strings and compared against local calendar dates (`getLocalTodayDate`) to prevent UTC/timezone day shifts.

## Windows setup (PowerShell in VS Code)

1. Install Node.js LTS (22.12+ or 24+), VS Code, Git, and MongoDB Community Server (as a Windows service).
2. Open `InternTrack` in VS Code and verify prerequisites:

```powershell
node -v
npm.cmd -v
git --version
Get-Service MongoDB
```

3. Backend setup (from project root):

```powershell
cd server
Copy-Item .env.example .env
npm.cmd ci
npm.cmd test
npm.cmd run test:api
npm.cmd run dev
```

Expected startup: `API ready at http://127.0.0.1:5000`. Keep this terminal open.

4. Frontend setup (second terminal from project root):

```powershell
cd client
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run dev
```

Open `http://127.0.0.1:5173`. Both servers bind to `127.0.0.1` loopback only.

## API

Base URL: `http://127.0.0.1:5000/api/applications`

| Method | Path | Behavior & Status Codes |
|---|---|---|
| `GET` | `/api/applications` | `200` JSON array sorted newest first (`createdAt`, `_id`) |
| `GET` | `/api/applications?status=Interview` | `200` filtered JSON array; `400` if `status` is not in `STATUSES` |
| `POST` | `/api/applications` | `201` created object; `400` invalid fields; `409` duplicate `(company, role, appliedDate)`; `413` >16kb; `415` non-JSON |
| `PATCH` | `/api/applications/:id` | `200` updated object (`assessmentDueDate: ""` or `null` clears deadline); `400` invalid ID/body; `404` missing; `409` conflict |
| `DELETE` | `/api/applications/:id` | `200` `{ message, _id }`; `400` invalid ID; `404` missing |

Example POST JSON (`Content-Type: application/json`):

```json
{
  "company": "Nova Lantern Labs (fictional)",
  "role": "Backend Intern",
  "status": "Assessment",
  "appliedDate": "2026-12-16",
  "assessmentDueDate": "2026-12-20"
}
```

## Testing

From `server`:

```powershell
npm.cmd test
npm.cmd run test:api
```

From `client`:

```powershell
npm.cmd test
npm.cmd run build
```

`server` API tests connect to MongoDB using an isolated random `interntrack_test_...` database and drop only that test database on completion. See [docs/TESTING.md](docs/TESTING.md) for verified test outputs and manual workflow checks, and [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md) for architecture notes.

## Screenshots / demo

Pending real UI capture after M3/M4 completion. Save sanitized screenshots under `docs/screenshots/` using fictional data only.

## AI development experience — Code0

Mandatory extension: `frigga.code0` (VS Code `1.151.0`, Code0 `2.3.2`).

- **C01 (Completed):** Reviewed `server/validation.js` & `server/tests/validation.test.js`. Accepted adapted edge-case unit tests; rejected broken `__proto__`/`constructor` assertions and unnecessary enum/year changes.
- **C02 (Completed):** Reviewed routes, Mongoose model, and error handling. Refuted contradictory `POST {}` / unchanged-`PATCH` claims, discovered and fixed a real `MongoNotConnectedError` -> `503` gap in `server/app.js`, and added `413` + DB unavailability integration tests.
- **C03–C04:** Pending. See [docs/CODE0_LOG.md](docs/CODE0_LOG.md) for full records.

## Known limitations

- Single-user local prototype without authentication, per-user isolation, rate limiting, or pagination (auth planned for M5 only if time remains).
- Reminders are in-app indicators computed against local calendar dates (`YYYY-MM-DD`); no email, push, or background OS notifications.
- `STATUSES` is defined in both `server/validation.js` and `client/src/App.jsx`.
- Interactive browser walkthrough (`W01`–`W12` in `docs/TESTING.md`) is pending personal Chrome testing (automated React workflow tests run in `happy-dom`).

## Before making a public repository

Verify `.env` and credentials are ignored (`git status --ignored`), review documentation and screenshots for personal data, finish remaining Code0 activities, and publish/submit the repository yourself.
