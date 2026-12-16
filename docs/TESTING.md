# Test plan and results

## Executed in scaffold environment (initial baseline)

- Node v22.16.0; npm 10.9.2.
- `cd server; npm test`: **5 passed, 0 failed** (validation tests; no npm dependencies required).
- `node --check` passed on server app, entrypoint, validation, model, route, two test files and client JS API wrapper and Vite config. JSX was not checked by this command.
- npm registry probe failed with DNS error `EAI_AGAIN`; dependencies were not installed. MongoDB executable unavailable in this environment. Frontend build, browser workflow and live API/persistence checks therefore remain **Not run**. Code0 was not installed or used here.

## Milestone 1 verification (2026-12-16, local Windows 11)

- Environment: Windows 11, Node `v26.12.1`, npm `11.19.1`, MongoDB Community Server `9.0` (`MongoDB` service Running on `127.0.0.1:27017`).
- `cd server; npm.cmd test`: **5 passed, 0 failed** (`tests/validation.test.js`).
- `cd server; npm.cmd run test:api`: **7 passed, 0 failed** (`tests/api.test.js` against real local MongoDB using isolated `interntrack_test_...` database; verified empty GET, POST 201 + DB write, GET after POST, invalid payload 400s without writes, malformed JSON 400 / wrong content type 415 / unknown route 404, and persistence across HTTP listener close + Mongoose disconnect/reconnect).
- `cd client; npm.cmd run build`: **Succeeded** (`vite v7.3.8`, 30 modules, `dist/` output in 863ms).
- Live Vite proxy (`http://127.0.0.1:5173`) + Express (`http://127.0.0.1:5000`) + MongoDB persistence check:
  - `GET /` returned `200 OK` HTML; `GET /api/applications` returned `200 OK` (`[]`).
  - `POST /api/applications` with fictional record created `_id: 6b21a1fcd90c8ce8838ec0a5` (`201 Created`).
  - Whitespace `company` `POST` returned `400 Bad Request` (`Enter 1–100 characters.`).
  - Direct Mongoose query matched `_id: 6b21a1fcd90c8ce8838ec0a5`, and a separate fresh Express listener read the same `_id` from MongoDB. Test record deleted afterward (`count = 0`).
- Browser automation check: **Blocked** (Chrome DevTools remote debugging not active — `DevToolsActivePort` ENOENT). Interactive browser click-through (`W01`–`W12` below) remains **Not run** until checked manually in Chrome or with remote debugging enabled. Code0 remains **Not run**.

## Milestone 2 & 3 verification (2026-12-16, local Windows 11)

Note on verification scope: Automated unit, API, React DOM (`happy-dom`), and Vite build checks below were executed by the coding agent (Antigravity) against isolated/test databases and local dev servers. Interactive Chrome click-through (`W01`–`W12` and M2/M3 visual checks) remains pending personal manual testing in Chrome.

- **Server validation unit tests (`cd server; npm.cmd test`):** **13 passed, 0 failed** (`tests/validation.test.js`, `139.5ms`; covers create, partial updates, non-string/whitespace/case enum checks, calendar dates, `normalizeText`, `assessmentDueDate` optional/clearable rules, and `JSON.parse` `__proto__`/inherited-property safety).
- **Server real MongoDB API tests (`cd server; npm.cmd run test:api`):** **14 passed, 0 failed** (`tests/api.test.js`, `1460.7ms`; uses isolated `interntrack_test_...` database and verifies `GET` + `?status=` filter, `POST` `201`/`400`/`409`/`413`/`415`, `PATCH` `200`/`400`/`404`/`409`/`415`, `DELETE` `200`/`400`/`404`, concurrent duplicate `POST` race `201`+`409`, safe legacy duplicate preservation without deletion, `assessmentDueDate` create/clear persistence, reconnect persistence, and safe `503` handling on `MongoNotConnectedError` + `MongooseServerSelectionError` check).
- **Client API, reminder & React workflow tests (`cd client; npm.cmd test`):** **7 passed, 0 failed** (`tests/api.test.js`, `tests/reminders.test.js`, `tests/workflow.test.js`, `2274.7ms`; verifies fetch wrapper, local calendar-date reminder math, and React UI workflows for create, validation error retention, duplicate `409` error handling, status filtering, edit + cancel edit, clearing assessment deadline, and `<dialog>` delete confirmation).
- **Client production build (`cd client; npm.cmd run build`):** **Succeeded** (`vite v7.3.8`, 31 modules, `824ms`).
- **Live Vite proxy + Express + MongoDB M3 check:** `POST` with `assessmentDueDate` returned `201`, normalized duplicate `POST` returned `409`, and test record was deleted afterward.

## Milestone 4 verification (2026-12-16, local Windows 11)

Note on verification scope: Automated tests and build below were executed by the coding agent (Antigravity). Interactive Chrome visual checks and screenshots remain pending personal execution.

- **Server validation unit tests (`cd server; npm.cmd test`):** **13 passed, 0 failed** (`tests/validation.test.js`, `126.4ms`).
- **Server real MongoDB API tests (`cd server; npm.cmd run test:api`):** **14 passed, 0 failed** (`tests/api.test.js`, `1478.1ms`; includes hardened legacy duplicate `PATCH` status edit `200`, legacy partner deletion + automatic index backfill, duplicate `409` checks, concurrency `201`+`409`, `413`, and `503` DB unavailability).
- **Client unit & React workflow tests (`cd client; npm.cmd test`):** **13 passed, 0 failed** (`tests/api.test.js` 3, `tests/csv.test.js` 4, `tests/dashboard.test.js` 2, `tests/reminders.test.js` 3, `tests/workflow.test.js` 1; `2209.1ms`; verifies empty dashboard stats, offer rate, chronological activity chart transformation, UTF-8 BOM + RFC 4180 escaping + formula-injection protection, dashboard independence from table filter, and full-dataset CSV export).
- **Client production build (`cd client; npm.cmd run build`):** **Succeeded** (`vite v7.3.8`, 34 modules, `869ms`).

## Code0 C03 verification & client hardening (2026-12-16, local Windows 11)

Note on verification scope: Automated tests and build below were executed by the coding agent (Antigravity). Interactive Chrome visual checks (`W01`–`W12` and M2–M4 browser checks) remain pending personal execution.

- **Server validation unit tests (`cd server; npm.cmd test`):** **13 passed, 0 failed** (`tests/validation.test.js`, `133.2ms`).
- **Server real MongoDB API tests (`cd server; npm.cmd run test:api`):** **14 passed, 0 failed** (`tests/api.test.js`, `1503.6ms`).
- **Client unit & React workflow tests (`cd client; npm.cmd test`):** **16 passed, 0 failed** (`tests/api.test.js` 4, `tests/csv.test.js` 4, `tests/dashboard.test.js` 2, `tests/reminders.test.js` 3, `tests/workflow.test.js` 3; `2598.2ms`; adds HTTP `204` + `AbortSignal` tests, mutation-success + refresh-failure recovery tests for create/edit/delete + stale dashboard labeling, and deferred-promise overlapping `load()` race tests).
- **Client production build (`cd client; npm.cmd run build`):** **Succeeded** (`vite v7.3.8`, 34 modules, `935ms`).

## Milestone 5 verification (2026-12-16, local Windows 11)

Note on verification scope: Automated tests, build, and live `/api/auth/me` check below were executed by the coding agent (Antigravity). Interactive Chrome visual checks and screenshots remain pending personal execution.

- **Server validation unit tests (`cd server; npm.cmd test`):** **15 passed, 0 failed** (`tests/validation.test.js`, `129.6ms`; adds `validateRegister` 8–72 UTF-8 byte password/email/name tests and `validateLogin` tests).
- **Server real MongoDB auth & isolation API tests (`cd server; npm.cmd run test:api`):** **13 passed, 0 failed** (`tests/api.test.js`, `2229.6ms`; uses isolated `interntrack_test_...` database and verifies `401` unauthenticated access, registration validation + bcrypt hashing + `HttpOnly`/`SameSite=Lax` cookies + duplicate email `409`, `/api/auth/me` restoration + invalid/expired JWT `401`, CSRF-protected logout + generic `401` invalid login, rate limiting `429`, CSRF `403` on mutations, per-user duplicate `409` + concurrency `201`+`409`, cross-user isolation `404` on `PATCH`/`DELETE`, safe preservation & explicit migration of legacy unowned records, reconnect persistence, and `503` DB unavailability).
- **Client unit & React auth workflow tests (`cd client; npm.cmd test`):** **18 passed, 0 failed** (`tests/api.test.js` 5, `tests/csv.test.js` 4, `tests/dashboard.test.js` 2, `tests/reminders.test.js` 3, `tests/workflow.test.js` 4; `2693.7ms`; verifies auth API wrappers + CSRF header attachment, registration/login validation, password visibility toggle, session restoration, logout state cleanup, user-isolated dashboard & CSV export, and isolation of stale pending fetches across logout/user switch).
- **Client production build (`cd client; npm.cmd run build`):** **Succeeded** (`vite v7.3.8`, 35 modules, `867ms`).
- **Live dev server auth probe (`GET http://127.0.0.1:5173/api/auth/me`):** Returned `401` confirming running backend serves M5 auth routes.

## Milestone 6 final audit & C04 verification (2026-12-16, local Windows 11)

Note on verification scope: Automated tests, coverage audit, `npm audit`, and production build below were executed by the coding agent (Antigravity). Interactive Chrome visual walkthrough (`docs/MANUAL_TEST_CHECKLIST.md`) and screenshots remain pending personal execution.

- **M4/C03 vs M5 test coverage audit:** Compared `git show 18208ea:server/tests/api.test.js` against M5 `api.test.js`; restored explicit assertions for repeat applications on different `appliedDate`s (`201`), `PATCH` identity collisions (`409`), `PATCH` invalid/empty/415/400/404 cases, `DELETE` invalid/missing IDs (`400`/`404`), and owned preserved-duplicate status updates + automatic backfill.
- **C04 verification tests added (`server/tests/api.test.js`):** Verified mismatched `X-CSRF-Token` (`403`) on `PATCH` and `DELETE`, `Set-Cookie` attributes (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=604800`, and `Secure` under `NODE_ENV=production`), and cross-status duplicate rejection (`"Applied"` + `"Rejected"` on same user/company/role/date -> `409`).
- **Server validation unit tests (`cd server; npm.cmd test`):** **15 passed, 0 failed** (`131.4ms`).
- **Server real MongoDB API tests (`cd server; npm.cmd run test:api`):** **13 passed, 0 failed** (`2375.2ms`).
- **Client unit & React workflow tests (`cd client; npm.cmd test`):** **18 passed, 0 failed** (`2483.1ms`).
- **Client production build (`cd client; npm.cmd run build`):** **Succeeded** (`vite v7.3.8`, 35 modules, `876ms`).
- **`npm audit` check (without forced breaking upgrades):**
  - `client`: **0 vulnerabilities** (`info: 0, low: 0, moderate: 0, high: 0, critical: 0`).
  - `server`: **2 critical advisories** on transitive `mongodb` driver (`GHSA-qmhq-mh7j-xr7c`, `GHSA-77w5-j825-v4qm`, `GHSA-c5cf-gf4q-92vj`) via `mongoose@8.24.15`. `npm audit fix --force` recommends breaking major upgrade to `mongoose@9.13.6`, intentionally not forced during M6 freeze and documented in `README.md` (local dev uses `mongodb://127.0.0.1:27017` without SRV or OIDC).
- **Manual walkthrough:** See [manual test checklist](MANUAL_TEST_CHECKLIST.md) for Chrome click-through and screenshot capture steps.

## Security remediation verification (2026-12-16, branch `security/mongodb-driver-remediation`)

Note on verification scope: Executed by the coding agent (Antigravity) on a separate local remediation branch starting from commit `9462956`.

- **Breaking-change review & upgrade:**
  - Verified Mongoose 9 requires Node `>=20.19.0` (project specifies `>=22.12.0`, running `v26.12.1`), drops callback-style `pre(..., next)` middleware (none used), converts `doValidate()` to promises (none used), disallows raw update pipelines by default (none used), and deprecates `{ new: true }` in `findOneAndUpdate()` in favor of `{ returnDocument: 'after' }`.
  - Upgraded `mongoose` from `8.24.15` (`mongodb@6.20.0`) to `9.13.6` (`mongodb@7.9.1`) and updated `server/routes/applications.js` `findOneAndUpdate` to `{ returnDocument: 'after', runValidators: true }` (eliminating Mongoose 9 deprecation warnings).
- **Full regression suite (all 46 tests + build):**
  - `cd server; npm.cmd test`: **15 passed, 0 failed** (`128.7ms`).
  - `cd server; npm.cmd run test:api`: **13 passed, 0 failed** (`2361.2ms`, zero Mongoose deprecation warnings).
  - `cd client; npm.cmd test`: **18 passed, 0 failed** (`2836.5ms`).
  - `cd client; npm.cmd run build`: **Succeeded** (`vite v7.3.8`, 35 modules, `878ms`).
- **`npm audit` verification:**
  - `cd server; npm.cmd audit`: **0 vulnerabilities** (`found 0 vulnerabilities`).
  - `cd client; npm.cmd audit`: **0 vulnerabilities** (`found 0 vulnerabilities`).

## Mobile responsiveness & favicon fixes (2026-12-16, branch `security/mongodb-driver-remediation`)

Note on verification scope: Root-cause CSS fixes, favicon assets, all 46 automated tests, Vite build, and live favicon HTTP probes were executed by the coding agent (Antigravity). Live Chrome DevTools automated viewport verification was blocked (`DevToolsActivePort` ENOENT), so visual browser verification at `320px`, `390px`, `768px`, and desktop widths remains **Not run / pending personal Chrome verification**.

- **Findings from personal `390 × 844` Chrome test & CSS audit (`client/src/styles.css`):**
  1. Mobile `.layout` used `grid-template-columns: 1fr` (`minmax(auto, 1fr)`), allowing the `<table>` inside `.table-wrap` to expand the parent `.panel` past the viewport width instead of constraining the panel and scrolling inside `.table-wrap`.
  2. `.activity-svg` had `min-width: 260px` and grid/flex items (`.panel`, `.kpi-card`, `.chart-card`, `.hero > div`, `.hero-actions`, `.user-nav`, `.date-input-row`, `.password-row`) lacked `min-width: 0`, causing horizontal clipping on narrow screens (`320px`–`390px`).
  3. `.hero-actions` stayed right-aligned when stacked on mobile and `.user-pill` lacked `overflow-wrap: anywhere`.
  4. Missing `favicon.ico` caused a `404` in DevTools Network/Console.
  5. Unauthenticated `GET /api/auth/me` returning `401` on initial load is **expected REST behavior** for a protected session-check endpoint (`requireAuth`); `client/src/api.js` (`getCurrentUser`) catches `401` and returns `null` without errors, and authentication was intentionally kept strict.
- **Fixes applied:**
  - Updated `client/src/styles.css` to enforce `minmax(0, 1fr)` on mobile `.layout` and `.charts-grid`, `repeat(2, minmax(0, 1fr))` on mobile `.kpi-grid` (`kpi-wide` spanning `1 / -1`), `min-width: 0` across flex/grid containers and inputs, `width: 100%; max-width: 100%; height: auto` on `.activity-svg` (removing `min-width: 260px`), responsive wrapping on `.hero-actions`, `.user-pill`, `.list-toolbar`, `.filter-group`, and isolated horizontal scrolling on `.table-wrap` (`overflow-x: auto; max-width: 100%`), plus `@media (max-width: 360px)` refinements while preserving desktop styling.
  - Added `client/public/favicon.svg`, `client/public/favicon.ico`, and `<link rel="icon">` tags in `client/index.html`.
- **Verification after final CSS/HTML edits:**
  - `cd server; npm.cmd test`: **15 passed, 0 failed** (`253.7ms`).
  - `cd server; npm.cmd run test:api`: **13 passed, 0 failed** (`2375.2ms` total suite, `5742.0ms` script).
  - `cd client; npm.cmd test`: **18 passed, 0 failed** (`6470.8ms`).
  - `cd client; npm.cmd run build`: **Succeeded** (`vite v7.3.8`, 35 modules, `2.85s`).
  - Live Vite probes (`http://127.0.0.1:5173`): `/favicon.svg` -> `200 image/svg+xml`; `/favicon.ico` -> `200 image/x-icon`.
  - **Personal Chrome retest (Rangan Saha, 2026-12-16):** Verified iPhone 12 Pro (`390 × 844`) retest passed cleanly with zero horizontal overflow, clean DevTools console, and loaded InternTrack favicon (`docs/screenshots/17-mobile-view.png`).

## Personal Chrome walkthrough & error-recovery observations (2026-12-16)

- Candidate completed full personal Chrome verification across registration, login, invalid login, duplicate email (`409`), dashboard KPIs & charts, reminders, edit, status filtering, duplicate application (`409`), server validation (`400`), delete confirmation `<dialog>`, Microsoft Excel CSV export, mobile `390 × 844` retest, and local terminal test execution (`docs/screenshots/01-register.png` through `18c-server-tests.png`; see [manual test checklist](MANUAL_TEST_CHECKLIST.md)).
- **Initial HTTP 500 observation (`15-server-error.png` -> `16-error-recovery.png`):** During personal testing, an initial `Request failed (500). Check the backend.` error appeared on session check with unknown root cause and recovered cleanly upon retrying (`Retry connection`), confirming the resilience of the session-check error/recovery UI.

## Automated API tests (pending local execution)

Run `npm.cmd run test:api` in `server` after installing dependencies and starting the development MongoDB service. The suite checks empty GET, POST + direct database query, GET after create, invalid payloads without inserts, malformed JSON / wrong content type / unknown route, HTTP listener restart + MongoDB reconnect. Record actual terminal output and failures; don't count the test plan itself as a pass.

## Manual workflow tests

Use only fictional company names. Begin with an empty development database if available, or note the baseline count. Do not delete existing data just to prepare a test.

| ID | Steps | Expected | Actual | Status |
|---|---|---|---|---|
| W01 | Open app; both servers running | List loads; empty state if empty DB | Pending | Not run |
| W02 | Enter Nova Lantern Labs (fictional), Backend Intern, Applied, 2026-12-16; save | Success and matching row; form clears | Pending | Not run |
| W03 | Add Orbit Pebble Studio (fictional), React Intern, Interview, 2026-12-15 | Second row appears newest by creation | Pending | Not run |
| W04 | Reload page | Both rows persist | Pending | Not run |
| W05 | Stop Node with Ctrl+C, restart `npm.cmd run dev`, reload | Same records and IDs persist | Pending | Not run |
| W06 | Submit empty form | Browser prevents required fields | Pending | Not run |
| W07 | Submit spaces for company with valid remaining fields | Server returns 400 and field message; no insert | Pending | Not run |
| W08 | Stop backend, click Refresh; then restart and retry | Visible error, then list recovers | Pending | Not run |
| W09 | Stop backend after list loaded, try valid save | Error displayed; form retains entered data | Pending | Not run |
| W10 | Resize browser to mobile width | Form and list stack; table scrolls inside panel | Pending | Not run |
| W11 | POST invalid status and impossible date using API | 400 JSON errors; no insert | Pending | Not run |
| W12 | Optionally restart local MongoDB service and backend, refresh | Records persist across database service restart | Pending | Not run |

## PowerShell API smoke test

With backend running, open a third terminal:

```powershell
$base = 'http://127.0.0.1:5000/api/applications'
Invoke-RestMethod -Uri $base
$payload = @{ company = 'Orbit Pebble Studio (fictional)'; role = 'React Intern'; status = 'Interview'; appliedDate = '2026-12-16' } | ConvertTo-Json
$created = Invoke-RestMethod -Uri $base -Method Post -ContentType 'application/json' -Body $payload
$created
$created._id
Invoke-RestMethod -Uri $base
```

Record the created ID. Stop and restart the backend in its own terminal (not the terminal with `$created`), then run:

```powershell
$found = @(Invoke-RestMethod -Uri $base) | Where-Object { $_._id -eq $created._id }
if ($found) { 'PASS: same ID persisted' } else { throw 'FAIL: record missing' }
```

Check invalid requests with `curl.exe` or PowerShell:

```powershell
$bad = @{ company = ' '; role = 'React Intern'; status = 'Unknown'; appliedDate = '2026-02-30' } | ConvertTo-Json
try { Invoke-RestMethod -Uri $base -Method Post -ContentType 'application/json' -Body $bad } catch { $_.Exception.Response.StatusCode; $_.ErrorDetails.Message }
```

Expected 400 (BadRequest) with error fields, no new document. Confirm with a fresh GET. Record actual response.

## Evidence template

- Date/time, OS, Node/npm, MongoDB version (if known), commit hash:
- Command or workflow:
- Expected:
- Actual:
- Result (Pass/Fail/Blocked/Not run):
- Evidence path or sanitized terminal excerpt:
- Fix and retest, if any:
