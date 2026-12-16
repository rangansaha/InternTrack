# InternTrack

A MERN application for students to manage internship applications, avoid duplicate entries, track assessment deadlines, and analyze progress with per-user authentication and data isolation. All sample records are fictional; this is not an application-submission service.

## Features

Implemented through Milestone 5:
- **User authentication & sessions:** Register, sign in, sign out, and restore session via `GET /api/auth/me` using `bcryptjs` password hashing (minimum 8 characters, maximum 72 UTF-8 bytes) and `HttpOnly` JWT cookies.
- **Security protections:** Double-submit CSRF protection (`X-CSRF-Token` matching `interntrack_csrf` cookie) on cookie-authenticated mutations, `SameSite=Lax` cookies, configurable `Secure` flag, per-IP fixed-window rate limiting on `/api/auth/*` (`429`), generic `401` login failures, and password-hash stripping on all responses.
- **Per-user data isolation:** Every application is scoped to `req.user._id` on `GET`, `POST`, `PATCH`, and `DELETE`; cross-user edits/deletes return `404` without exposing document existence. Logging out or switching users clears all cached application/dashboard state and aborts pending fetches.
- **Create, edit, and delete applications:** Full CRUD with company, role, recruitment status (`Applied`, `Assessment`, `Interview`, `Offer`, `Rejected`), application date, and optional assessment deadline, plus native `<dialog>` delete confirmation.
- **Status filtering:** Server-backed status filter (`GET /api/applications?status=...`) with contextual empty state.
- **Per-user duplicate detection:** Normalizes `company` and `role` (trimmed, collapsed spaces, case-insensitive) + `appliedDate` scoped by `userId`, backed by a MongoDB partial unique index (`unique_user_normalized_application`) for concurrency safety (`409 Conflict`). **Intentional policy:** repeat applications to the same company and role on *different* `appliedDate`s are allowed, and separate users can independently track the same company/role/date.
- **In-app assessment reminders:** Optional `assessmentDueDate` with server-side calendar-date validation, clear/edit support, and timezone-safe local calendar-date indicators (**Overdue**, **Due today**, **Upcoming**, or **Closed** for `Offer`/`Rejected`). Reminders are in-app indicators only.
- **Dashboard & charts:** Displays total, per-status counts, upcoming and overdue assessment counts, offer rate (`Offers / Total applications × 100`), a Status Distribution bar chart, and a chronological Activity Over Time SVG chart. Metrics always reflect **all** of the authenticated user's applications regardless of table filter, and label cached data as stale if a refresh fails.
- **CSV export:** Exports **all** of the authenticated user's applications (`Company`, `Role`, `Status`, `Application Date`, `Assessment Deadline`) with UTF-8 BOM for Microsoft Excel compatibility, RFC 4180 escaping, formula-injection neutralization, a local date-stamped filename (`interntrack-applications-YYYY-MM-DD.csv`), and no database IDs or internal normalized fields.

## Stack and architecture

React 19 + Vite 7 (frontend), Node.js + Express 5 (HTTP API), MongoDB + Mongoose 9 (database), `bcryptjs` + `jsonwebtoken` (authentication). Native `fetch`; lightweight custom SVG/CSS charts (chosen over Recharts to maintain React 19 compatibility with zero extra frontend chart dependencies); plain JavaScript.

```text
React AuthPanel / Dashboard / Form / Table / CSV (client/src/)
  -> CSRF + cookie-aware fetch wrapper (client/src/api.js)
  -> Vite /api proxy (same-origin local dev & preview)
  -> Express app, rate limiter, auth & CSRF middleware (server/app.js, server/middleware/)
  -> Auth & user-scoped Application routes (server/routes/auth.js, server/routes/applications.js)
  -> Explicit validation & normalization (server/validation.js)
  -> Mongoose User & Application models + per-user unique index (server/models/)
  -> MongoDB users & applications collections
```

`server/index.js` validates required environment variables (`MONGODB_URI` and `JWT_SECRET` >= 32 chars), connects to MongoDB, ensures user/application indexes via `ensureApplicationIndexes()`, and then starts the HTTP listener. Separating `createApp()` in `server/app.js` from `server/index.js` lets tests run on ephemeral ports with custom rate-limit settings.

## Security decisions

- **HttpOnly JWT cookies + `X-CSRF-Token` double-submit:** Storing the JWT in an `HttpOnly` cookie prevents JavaScript/XSS from reading the token, `SameSite=Lax` blocks cross-site POST/PATCH/DELETE cookies, and requiring `X-CSRF-Token` to match the `interntrack_csrf` cookie proves mutating requests come from the same origin.
- **Bcrypt 72-byte limit enforced explicitly:** Bcrypt silently truncates passwords longer than 72 UTF-8 bytes; `validateRegister` enforces `Buffer.byteLength(password, 'utf8') <= 72` instead of truncating silently.
- **`404` on cross-user access:** `PATCH` and `DELETE` query `{ _id, userId: req.user._id }` so an unauthorized user gets `404` whether an ID doesn't exist or belongs to someone else.

## Legacy data migration (pre-M5 records)

Upgrading from M1–M4 drops the old global index (`unique_normalized_application`) and creates the per-user partial unique index (`unique_user_normalized_application` with `userId: { $type: 'objectId' }`). Pre-existing unowned records (`userId` missing) are **preserved safely without deletion or arbitrary auto-assignment** and stay hidden from user queries.

To explicitly assign legacy unowned records to a registered user after M5 registration:

```powershell
cd server
# 1. Dry run (prints counts without modifying data):
node scripts/migrate-legacy-owner.js --email student@example.com
# 2. Apply assignment (skips conflicting duplicates safely without deleting them):
node scripts/migrate-legacy-owner.js --email student@example.com --apply
```

## Windows setup (PowerShell in VS Code)

1. Install Node.js LTS (22.12+ or 24+), VS Code, Git, and MongoDB Community Server (as a Windows service).
2. Configure `server/.env` from `server/.env.example`:

```powershell
cd server
Copy-Item .env.example .env
# Edit server/.env and set a unique random JWT_SECRET (>= 32 characters)
npm.cmd ci
npm.cmd test
npm.cmd run test:api
npm.cmd run dev
```

Required environment variables in `server/.env`:
- `PORT`: Backend port (default `5000`)
- `MONGODB_URI`: MongoDB connection string (e.g., `mongodb://127.0.0.1:27017/interntrack`)
- `JWT_SECRET`: Random secret at least 32 characters long (never commit)
- `JWT_EXPIRES_IN`: Token lifetime (default `7d`)
- `COOKIE_SECURE`: Set `false` for local `http://127.0.0.1`, `true` when served over HTTPS

3. Frontend setup (second terminal):

```powershell
cd client
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run dev
```

Open `http://127.0.0.1:5173`. Both servers bind to `127.0.0.1` loopback only.

## API

Base URL: `http://127.0.0.1:5000`

### Authentication endpoints
| Method | Path | Behavior & Status Codes |
|---|---|---|
| `POST` | `/api/auth/register` | `201` `{ user, csrfToken }` + cookies; `400` validation; `409` duplicate email; `429` rate limit |
| `POST` | `/api/auth/login` | `200` `{ user, csrfToken }` + cookies; `400` validation; `401` generic invalid credentials; `429` rate limit |
| `POST` | `/api/auth/logout` | `200` clears cookies (`403` if authenticated without valid `X-CSRF-Token`) |
| `GET` | `/api/auth/me` | `200` `{ user, csrfToken }` if valid session; `401` if missing/invalid/expired |

### Protected application endpoints (require auth cookie; mutations require `X-CSRF-Token`)
| Method | Path | Behavior & Status Codes |
|---|---|---|
| `GET` | `/api/applications` | `200` authenticated user's records newest first (`401` unauthenticated) |
| `GET` | `/api/applications?status=Interview` | `200` filtered records for current user; `400` invalid status |
| `POST` | `/api/applications` | `201` created object; `400` invalid fields; `403` CSRF; `409` per-user duplicate; `413` >16kb; `415` non-JSON |
| `PATCH` | `/api/applications/:id` | `200` updated object; `400` invalid ID/body; `403` CSRF; `404` missing/other owner; `409` conflict |
| `DELETE` | `/api/applications/:id` | `200` `{ message, _id }`; `400` invalid ID; `403` CSRF; `404` missing/other owner |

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

See [docs/TESTING.md](docs/TESTING.md) for verified test outputs, [docs/MANUAL_TEST_CHECKLIST.md](docs/MANUAL_TEST_CHECKLIST.md) for manual Chrome verification & screenshot instructions, [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md) for architecture notes, and [docs/INTERVIEW_GUIDE.md](docs/INTERVIEW_GUIDE.md) for interview Q&A and the 3-minute demo script.

## Screenshots / demo

All screenshots below show real local execution on Windows 11 with fictional accounts and companies only.

### Authentication & Dashboard
![Sign in screen](docs/screenshots/02-login.png)

![Dashboard metrics and charts](docs/screenshots/03-dashboard.png)

### Application Management, Validation & Delete Confirmation
![Applications form, reminders, and list](docs/screenshots/04-applications.png)

![Normalized duplicate prevention (409)](docs/screenshots/08-duplicate-validation.png)

![Native modal delete confirmation](docs/screenshots/10-delete-confirmation.png)

### CSV Export (Microsoft Excel) & Mobile Responsive View (390 × 844)
![Exported CSV in Microsoft Excel](docs/screenshots/11-csv-export.png)

![Mobile 390x844 iPhone 12 Pro responsive view](docs/screenshots/17-mobile-view.png)

Additional verification evidence is indexed in [docs/screenshots/README.md](docs/screenshots/README.md), including [registration](docs/screenshots/01-register.png), [assessment reminders](docs/screenshots/05-reminders.png), [edit mode](docs/screenshots/06-edit-application.png), [status filtering](docs/screenshots/07-status-filter.png), [input validation](docs/screenshots/09-input-validation.png), [invalid login](docs/screenshots/13-invalid-login.png), [duplicate email](docs/screenshots/14-duplicate-email.png), [initial 500 error & recovery](docs/screenshots/15-server-error.png) ([recovered](docs/screenshots/16-error-recovery.png)), and [terminal test/build runs](docs/screenshots/18a-server-tests.png) ([API tests](docs/screenshots/18b-server-tests.png), [client tests & build](docs/screenshots/18c-server-tests.png)).

## AI development experience — Code0

Mandatory extension: `frigga.code0` (VS Code `1.151.0`, Code0 `2.3.2`). All four genuine Code0 activities (`C01`–`C04`) are complete and verified:

- **C01 (Completed):** Reviewed `server/validation.js` & `server/tests/validation.test.js`. Accepted adapted edge-case unit tests; rejected flawed `__proto__`/`constructor` assertions and unnecessary enum/year changes.
- **C02 (Completed):** Reviewed routes, Mongoose model, and error handling. Refuted contradictory `POST {}` / unchanged-`PATCH` claims, discovered and fixed a real `MongoNotConnectedError` -> `503` gap in `server/app.js`, and added `413` + DB unavailability integration tests.
- **C03 (Completed):** Reviewed `client/src/App.jsx`, `api.js`, and `Dashboard.jsx`. Fixed mutation-success vs refresh-failure masking + stale dashboard banner + `Retry refresh`, added `AbortController` + request sequence guards, and added HTTP `204` handling (classified as latent against `200 JSON` backend).
- **C04 (Completed):** Independently refuted 3 context-blind/inverted security & duplicate claims against `middleware/auth.js`, `routes/auth.js`, `api.js`, and `Application.js`, and added explicit CSRF/cookie/cross-status `409` verification tests.

See [docs/CODE0_LOG.md](docs/CODE0_LOG.md) for complete records and reflection.

## Known limitations

- Dependency audit status: both `server` (`mongoose@9.13.6` / `mongodb@7.9.1`) and `client` currently report **0 vulnerabilities** via `npm audit`.
- Rate limiting is in-memory per Node process (resets on restart; suitable for single-instance local use, not distributed production clusters).
- No email verification, password reset flow, pagination, or server-side token revocation list on logout (JWT remains stateless until expiry, though cleared from the client's `HttpOnly` cookie on logout).
- Reminders are in-app indicators computed against local calendar dates (`YYYY-MM-DD`); no email, push, or background OS notifications.
- `STATUSES` is defined in `server/validation.js`, `client/src/App.jsx`, and `client/src/dashboard.js`.
- During personal Chrome verification, an initial transient HTTP `500` occurred on session check (root cause unknown) and recovered cleanly via `Retry connection` ([evidence](docs/screenshots/15-server-error.png)).

## Before making a public repository

Verify `.env` and credentials are ignored (`git status --ignored`), review documentation and screenshots to ensure no secrets or personal data are exposed, and publish/submit the repository yourself.
