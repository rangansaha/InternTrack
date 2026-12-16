<div align="center">

<img src="client/public/favicon.svg" alt="InternTrack Logo" width="80" height="80" />

# InternTrack.

### One place for every internship application. ✨

[![Tests](https://img.shields.io/badge/Tests-46%20Passing-22c55e?style=for-the-badge&logo=checkmarx&logoColor=white)](docs/TESTING.md)
[![Security Audit](https://img.shields.io/badge/npm%20audit-0%20Vulnerabilities-16a34a?style=for-the-badge&logo=npm&logoColor=white)](docs/TESTING.md)
[![Code0](https://img.shields.io/badge/Code0-4%20Activities%20Logged-1d5db6?style=for-the-badge&logo=visualstudiocode&logoColor=white)](docs/CODE0_LOG.md)

A full-stack MERN internship application tracker built with isolated user authentication, per-user duplicate protection, timezone-safe assessment reminders, live analytics charts, and Excel-ready CSV exports. All sample records are fictional.

<br>

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Database-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Mongoose](https://img.shields.io/badge/Mongoose-9.13-880000?style=for-the-badge&logo=mongoose&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-HttpOnly%20Cookies-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)

<br>

**🔐 Isolated Auth · 🛡️ Duplicate Guard · ⏰ In-App Reminders · 📊 Analytics Dashboard · 📄 Safe CSV Export**

</div>

---

## 🌟 About The Project

**InternTrack** helps students manage internship applications in one organized, private workspace.

Instead of juggling messy spreadsheets and losing track of assessment deadlines, each user gets an isolated tracker backed by server-side validation, MongoDB uniqueness guarantees, live portfolio metrics, and formula-safe CSV exports.

> **Note:** Built as a technical assessment project using fictional internship records only. This is not an automated job-submission service.

---

## ✨ Features

### 🔐 Authentication & Per-User Data Isolation

- 🪪 **Account lifecycle:** Register, sign in, sign out, and restore sessions via `GET /api/auth/me`
- 🔒 **Password security:** `bcryptjs` hashing with explicit **8-character minimum** and **72 UTF-8 byte maximum**
- 🍪 **Hardened sessions:** `HttpOnly` + `SameSite=Lax` JWT cookies (`interntrack_token`) with environment-aware `Secure` flag
- 🛡️ **CSRF & brute-force defense:** Double-submit `X-CSRF-Token` verification (`403`) + per-IP auth rate limiting (`429`)
- 👁️ **Auth UX:** Password visibility toggle (`Show` / `Hide`), inline validation, and automatic state/fetch cleanup on logout

---

### 📋 Application Management & Validation

| Capability | Details |
|---|---|
| ➕ **Create & Edit** | Company, role, status (`Applied`, `Assessment`, `Interview`, `Offer`, `Rejected`), application date, and optional assessment deadline |
| 🗑️ **Safe Delete** | Native modal `<dialog>` confirmation with `Cancel` autofocus and `Esc` dismissal |
| 🔍 **Status Filter** | Server-backed `GET /api/applications?status=...` with contextual empty-state reset |
| ✅ **Strict Validation** | Server-side type checks, trimming, allowlisted fields, ObjectId validation (`400`/`404`), and `16kb` payload guard (`413`) |
| 🔄 **Race & Error Resilience** | `AbortController` + sequence guards prevent stale filter overwrites; `Retry refresh` & **Stale data** badges distinguish save success from reload failures |

---

### 🛡️ Per-User Duplicate Detection

- Normalizes `company` and `role` (trimmed, collapsed internal whitespace, case-insensitive) + `appliedDate`, scoped per `userId`
- Enforced at both the route layer and MongoDB via a partial unique compound index (`unique_user_normalized_application`) -> returns **`409 Conflict`** even under concurrent requests
- **Intentional policy:** Repeat applications to the same company & role on *different* `appliedDate`s are allowed; separate users can independently track the same company/role/date

---

### ⏰ Assessment Deadlines & In-App Reminders

- Optional `assessmentDueDate` (`YYYY-MM-DD`) validated on the server and clearable via **Clear** / `PATCH`
- Timezone-safe local calendar math (`getLocalTodayDate`) avoids UTC day-shift drift
- Color + text-labeled in-app indicators: 🔴 **Overdue** · 🟡 **Due today** · 🔵 **Upcoming** · ⚪ **Closed** (`Offer`/`Rejected`)

---

### 📊 Live Dashboard & Safe CSV Export

- 📈 **Filter-independent KPIs:** Total, per-status counts, Upcoming & Overdue assessment counts, and Offer rate (`Offers / Total applications × 100`) always reflect **all** of the user's records
- 📉 **Lightweight Charts:** Custom accessible Status Distribution bars & chronological Activity Over Time SVG chart (zero extra chart-library dependencies, full React 19 compatibility)
- 📄 **Excel-Ready CSV Export:** Exports all user applications (`Company`, `Role`, `Status`, `Application Date`, `Assessment Deadline`) with UTF-8 BOM (`\uFEFF`), RFC 4180 escaping, `interntrack-applications-YYYY-MM-DD.csv` filename, formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`), and zero database IDs or internal fields

---

## 🧠 Architecture

```text
               ┌────────────────────────────────┐
               │       React 19 + Vite UI       │
               │ AuthPanel · Dashboard · Table  │
               │  Reminders · CSV Export (BOM)  │
               └───────────────┬────────────────┘
                               │  Same-origin /api proxy
                               │  HttpOnly cookie + X-CSRF-Token
                               ▼
               ┌────────────────────────────────┐
               │       Express 5 HTTP API       │
               │  Rate Limiter · Auth & CSRF    │
               │  Validation · Error Middleware │
               └──────────┬──────────┬──────────┘
                          │          │
             ┌────────────┘          └────────────┐
             ▼                                    ▼
┌─────────────────────────┐          ┌──────────────────────────┐
│     User Collection     │          │  Application Collection  │
│  Unique email · bcrypt  │          │  userId-scoped CRUD      │
└─────────────────────────┘          │  Partial unique index    │
                                     └──────────────────────────┘
```

`server/index.js` validates `MONGODB_URI` and `JWT_SECRET` (`>= 32` chars), connects to MongoDB, ensures indexes via `ensureApplicationIndexes()`, and starts listening. Keeping `createApp()` separate in `server/app.js` lets integration tests run cleanly on ephemeral ports.

---

## 📸 Screenshots & Verification

All screenshots were captured locally on Windows 11 (`http://127.0.0.1:5173`) using fictional accounts and demo data only.

### 🔐 Sign In & 📊 Analytics Dashboard
![Sign in screen](docs/screenshots/02-login.png)

![Dashboard metrics and charts](docs/screenshots/03-dashboard.png)

### 📋 Application Management, Duplicate Guard & Delete Confirmation
![Applications form, reminders, and list](docs/screenshots/04-applications.png)

![Normalized duplicate prevention (409)](docs/screenshots/08-duplicate-validation.png)

![Native modal delete confirmation](docs/screenshots/10-delete-confirmation.png)

### 📄 Excel CSV Export & 📱 Mobile Responsive View (`390 × 844`)
![Exported CSV in Microsoft Excel](docs/screenshots/11-csv-export.png)

![Mobile 390x844 iPhone 12 Pro responsive view](docs/screenshots/17-mobile-view.png)

<details>
<summary>🔎 View all 19 verification screenshots & terminal logs</summary>

| Evidence | Description |
|---|---|
| [01-register.png](docs/screenshots/01-register.png) | Create account view & password hint |
| [05-reminders.png](docs/screenshots/05-reminders.png) | Overdue, Due today & Upcoming reminder indicators |
| [06-edit-application.png](docs/screenshots/06-edit-application.png) | Edit application form & highlighted table row |
| [07-status-filter.png](docs/screenshots/07-status-filter.png) | Status filter active (`Interview`) with full dashboard preserved |
| [09-input-validation.png](docs/screenshots/09-input-validation.png) | Server-side field validation (`400`) |
| [13-invalid-login.png](docs/screenshots/13-invalid-login.png) | Generic `Invalid email or password.` (`401`) |
| [14-duplicate-email.png](docs/screenshots/14-duplicate-email.png) | Duplicate email rejection (`409`) |
| [15-server-error.png](docs/screenshots/15-server-error.png) | Initial transient HTTP `500` error banner (`Retry connection`) |
| [16-error-recovery.png](docs/screenshots/16-error-recovery.png) | Clean recovery to live Dashboard |
| [18a-server-tests.png](docs/screenshots/18a-server-tests.png) | Server validation unit tests (`15/15`) |
| [18b-server-tests.png](docs/screenshots/18b-server-tests.png) | Server real MongoDB auth & API tests (`13/13`) |
| [18c-server-tests.png](docs/screenshots/18c-server-tests.png) | Client unit/workflow tests (`18/18`) & Vite build |

Full screenshot index: [docs/screenshots/README.md](docs/screenshots/README.md).

</details>

---

## 🛡️ Security Decisions & Legacy Migration

- **HttpOnly JWT + `X-CSRF-Token`:** JWTs live in `HttpOnly` cookies (blocking XSS `document.cookie` theft), `SameSite=Lax` blocks cross-site mutations while preserving top-level navigation, and `requireCsrf` verifies `X-CSRF-Token` against `interntrack_csrf` with `crypto.timingSafeEqual`.
- **Cross-user `404`:** `PATCH` and `DELETE` scope queries by `{ _id, userId: req.user._id }`, returning `404` so callers cannot probe whether another user's ID exists.
- **Explicit legacy migration (`pre-M5` data):** Unowned records without `userId` are preserved safely without deletion or arbitrary auto-assignment. To assign them to a registered user explicitly:

```powershell
cd server
node scripts/migrate-legacy-owner.js --email student@example.com        # Dry run
node scripts/migrate-legacy-owner.js --email student@example.com --apply # Apply safely
```

---

## 🚀 Running Locally (Windows PowerShell)

### Prerequisites

| Requirement | Version / Notes |
|---|---|
| **Node.js** | `>= 22.12.0` (verified on `v26.12.1`) |
| **MongoDB Community Server** | Running Windows service `MongoDB` on `127.0.0.1:27017` |
| **Git & VS Code** | Recommended for local dev and Code0 workflow |

### 1. Configure & start the backend

`server/.env` is gitignored — create it from `server/.env.example`:

```powershell
cd server
Copy-Item .env.example .env
# Set a random JWT_SECRET (>= 32 characters) inside server/.env
npm.cmd ci
npm.cmd run dev
```

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `5000` | Express server port (`127.0.0.1`) |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/interntrack` | Primary MongoDB database URI |
| `JWT_SECRET` | *(required)* | Signing key (`>= 32` chars; startup fails fast if missing) |
| `JWT_EXPIRES_IN` | `7d` | JWT & cookie lifetime |
| `COOKIE_SECURE` | `false` | `false` for local HTTP; `true` over HTTPS in production |
| `TEST_MONGODB_URI` | *(optional)* | Isolated test server URI (`interntrack_test_<uuid>`) |

Expected output: `API ready at http://127.0.0.1:5000`.

### 2. Start the frontend

In a second terminal:

```powershell
cd client
npm.cmd ci
npm.cmd run dev
```

Open **http://127.0.0.1:5173** (bound to loopback `127.0.0.1` only).

---

## 📡 API Reference

### Authentication (`/api/auth`)

| Method | Path | Responses |
|---|---|---|
| `POST` | `/api/auth/register` | `201` `{ user, csrfToken }` + cookies · `400` validation · `409` duplicate email · `429` rate limit |
| `POST` | `/api/auth/login` | `200` `{ user, csrfToken }` + cookies · `400` validation · `401` invalid credentials · `429` rate limit |
| `POST` | `/api/auth/logout` | `200` clears cookies (`403` if authenticated without valid `X-CSRF-Token`) |
| `GET` | `/api/auth/me` | `200` `{ user, csrfToken }` · `401` unauthenticated/expired |

### Applications (`/api/applications` — auth cookie required; mutations require `X-CSRF-Token`)

| Method | Path | Responses |
|---|---|---|
| `GET` | `/api/applications` | `200` current user's applications (newest first) · `401` unauthenticated |
| `GET` | `/api/applications?status=Interview` | `200` status-filtered records · `400` invalid status |
| `POST` | `/api/applications` | `201` created object · `400` invalid · `403` CSRF · `409` duplicate · `413` >16kb · `415` non-JSON |
| `PATCH` | `/api/applications/:id` | `200` updated object · `400` invalid ID/body · `403` CSRF · `404` missing/other owner · `409` conflict |
| `DELETE` | `/api/applications/:id` | `200` `{ message, _id }` · `400` invalid ID · `403` CSRF · `404` missing/other owner |

---

## 🧪 Testing & Security Audit

```powershell
# Server unit + real MongoDB API tests (isolated random test DB)
cd server
npm.cmd test
npm.cmd run test:api

# Client API, CSV, Dashboard, Reminder & React workflow tests + production build
cd client
npm.cmd test
npm.cmd run build
```

| Check | Result |
|---|---|
| `server` validation unit tests | ✅ **15 / 15 passed** |
| `server` real MongoDB auth & API tests | ✅ **13 / 13 passed** |
| `client` API, CSV, dashboard, reminder & React workflow tests | ✅ **18 / 18 passed** |
| `client` Vite production build | ✅ **Succeeded** (`35 modules`) |
| `npm audit` (`server` & `client`) | ✅ **0 vulnerabilities** |

---

## 🤖 AI Development Experience — Code0

Mandatory extension: `frigga.code0` (`2.3.2` in VS Code `1.151.0`). Four genuine development activities (`C01`–`C04`) were completed and independently verified:

| ID | Focus | Outcome |
|---|---|---|
| **C01** | `server/validation.js` boundary review | Accepted adapted edge-case tests; rejected broken `__proto__`/`constructor` assertions (`Object.prototype` inheritance) and unnecessary enum/year changes. |
| **C02** | Routes, model & error middleware | Refuted contradictory `POST {}` / unchanged-`PATCH` claims; discovered & fixed real `MongoNotConnectedError` -> `503` gap in `server/app.js`. |
| **C03** | `App.jsx`, `api.js` & `Dashboard.jsx` | Fixed reload-failure masking + stale dashboard banner + `Retry refresh`, added `AbortController` + sequence guards, and added latent `204` support. |
| **C04** | Auth security & duplicate-index review | Independently refuted all 3 context-blind/inverted suggestions; added explicit CSRF (`403`), `Set-Cookie` (`Secure`/`HttpOnly`), and cross-status `409` tests. |

Full logs and reflection: [docs/CODE0_LOG.md](docs/CODE0_LOG.md).

---

## 🗂️ Project Documentation

| Document | Purpose |
|---|---|
| [PROJECT_STATUS.md](PROJECT_STATUS.md) | Cross-AI milestone, verification, and session log |
| [docs/TESTING.md](docs/TESTING.md) | Detailed automated test, audit, and remediation records |
| [docs/MANUAL_TEST_CHECKLIST.md](docs/MANUAL_TEST_CHECKLIST.md) | Confirmed personal Chrome test checklist (`M01`–`M19`) |
| [docs/CODE0_LOG.md](docs/CODE0_LOG.md) | Complete Code0 `C01`–`C04` logs and reflection |
| [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md) | Architecture walkthrough & troubleshooting notes |
| [docs/INTERVIEW_GUIDE.md](docs/INTERVIEW_GUIDE.md) | 30 likely interview Q&As & 3-minute live demo script |

---

## ⚠️ Known Limitations

- **Dependency audit:** Both `server` (`mongoose@9.13.6`, `mongodb@7.9.1`) and `client` report **0 vulnerabilities** via `npm audit`.
- **Rate limiting:** In-memory per Node process (resets on restart; suited to single-instance local use).
- **Auth scope:** No email verification, password reset, pagination, or server-side JWT blocklist on logout (cookies are cleared client-side on logout).
- **Reminders:** In-app indicators only against local calendar dates (`YYYY-MM-DD`); no email/push background notifications.
- **Status list:** `STATUSES` is defined in `server/validation.js`, `client/src/App.jsx`, and `client/src/dashboard.js`.
- **Transient startup note:** During personal Chrome testing, an initial transient HTTP `500` occurred on session check (root cause unknown) and recovered cleanly via `Retry connection` ([evidence](docs/screenshots/15-server-error.png)).
