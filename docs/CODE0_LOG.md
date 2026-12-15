# Code0 development activity log

## Setup

In VS Code, Ctrl+Shift+X -> search `@id:frigga.code0` -> confirm the Frigga publisher -> Install. Or run `code --install-extension frigga.code0` if the `code` command is available. Follow the extension's actual onboarding/authentication screens. Keep tokens and credentials out of screenshots, prompts and Git. Do not share `.env` or real application data with AI tools.

Capture the environment:

```powershell
code --version
code --list-extensions --show-versions | Select-String 'frigga.code0'
node -v
npm.cmd -v
```

Record OS, versions and setup result here:
- OS: Windows 11 x64
- VS Code: `1.151.0` (commit `b0a88f1ae0e77a6c2f8c67a67ff4f514ab307a97`)
- Code0: `2.3.2` (`frigga.code0`)
- Node.js: `26.12.1`
- npm: `11.19.1`
- Git: `2.56.1.windows.2`

## Four real tasks to perform

The prompts below are proposed activities, NOT completed usage. Review suggestions before applying; use small diffs and rerun relevant tests. If blocked by the extension, record the exact error and retry or choose a different genuine task.

| ID | Task / suggested prompt | Independent verification | Actual result |
|---|---|---|---|
| C01 | Review `server/validation.js`: find a missing boundary case, explain why and propose one test before changing the code. | Read the function, add the test yourself or review the diff, run `npm.cmd test` before and after. | Completed (2026-12-16): added 4 adapted edge-case tests; rejected flawed `__proto__`/`constructor` assertion and unnecessary enum/year changes. `11/11` pass. |
| C02 | Trace POST `/api/applications` through route, validation, model and DB; identify one failure path and propose an improvement. | Follow source files manually, run API tests, inspect invalid response and stored record. | Completed (2026-12-16): refuted contradictory `POST {}` and unchanged-`PATCH` claims; caught & fixed real `MongoNotConnectedError` -> `503` gap; added `413` and DB unavailability tests. |
| C03 | Review `client/src/App.jsx` and `api.js` for save failure, loading and stale-list behavior. Suggest a focused fix or a missing workflow test. | Stop/restart backend, check error and recovery in browser; review actual diff; run client build. | Completed (2026-12-16): confirmed reload-failure masking, load() race condition, and latent 204 empty-body issue; fixed all three with retry-refresh, stale dashboard labeling, AbortController/sequence guard, and 204 support. `16/16` client tests pass. |
| C04 | Review the persistence test in `server/tests/api.test.js`. Explain what it proves and what it does not; propose a safe additional test. | Check isolated database name and cleanup, run real API test; verify same ID after actual backend restart. | Completed (2026-12-16): reviewed Code0 C04 security/duplicate claims against full codebase; refuted all 3 flawed recommendations and added explicit CSRF/cookie/cross-status `409` verification tests (`13/13` API tests pass). |

## Completed activities

### Activity C01
- Timestamp and Code0 version: 2026-12-16 ~02:17 IST (`frigga.code0` `2.3.2` in VS Code `1.151.0`).
- Goal and files inspected: Review `server/validation.js` and `server/tests/validation.test.js` for missing validation edge cases before modifying production logic.
- Exact prompt entered: *"Review: server/validation.js & server/tests/validation.test.js"* (user invoked C01 in Code0 with both files open).
- Actual suggestion (short sanitized excerpt or summary):
  - Listed 7 covered areas and proposed 10 missing edge cases with 9 unit test blocks:
    1. `status` non-string types (`1`, `true`, `null`, `{}`, `[]`, `''`) and suggested a separate type error message.
    2. `status` surrounding whitespace (`' Applied'`, `'Applied '`, `' Applied '`) — flagged rejecting padded status as a top-3 risk.
    3. `status` case variations (`'applied'`, `'APPLIED'`).
    4. `appliedDate` non-string types (`Date`, epoch number, `true`, `null`, `{}`).
    5. `company` / `role` non-space whitespace (`\t`, `\n`, `\r`, `\u00A0`, `\u2003`).
    6. `appliedDate` empty string `""`.
    7. `validDate` year-range boundaries (`1900`–`2100`) — flagged lack of year cap as a top-3 risk.
    8. `appliedDate` with ISO time component (`2026-12-16T10:00:00Z`).
    9. Prototype-pollution keys (`__proto__`, `constructor`) asserting `result.data.__proto__ === undefined` and `result.data.constructor === undefined` on an object literal `{ ...sample, __proto__: { polluted: true }, constructor: { polluted: true } }`.
- What I independently checked and why:
  - Inspected `server/validation.js` lines 1–44 (`STATUSES`, `validDate`, `validateApplication`) and checked JavaScript object semantics:
    - **Flaw in Code0 test #9 (`__proto__` / `constructor`):** Plain objects `{}` inherit `Object.prototype`, so `result.data.__proto__` evaluates to `Object.prototype` (not `undefined`) and `result.data.constructor` evaluates to `Object` (not `undefined`). Code0's suggested `assert.equal(result.data.__proto__, undefined)` and `assert.equal(result.data.constructor, undefined)` would fail immediately. Additionally, `{ ...sample, __proto__: ... }` in an object literal sets the prototype rather than creating an own `"__proto__"` key (unlike `JSON.parse('{"__proto__": ...}')`, which simulates an Express JSON request). Also checked `Object.hasOwn(body, field)` in `partial: true` mode against inherited properties via `Object.create(...)`.
    - **Intentional enum & date behavior:** Confirmed `STATUSES.includes(body.status)` intentionally enforces strict exact-match enums matching the `<select>` UI and Mongoose `enum: STATUSES`, and `validDate` intentionally rejects timestamps with time parts (`2026-12-16T10:00:00Z`) to avoid UTC day-shift bugs.
- Actual command/test result:
  - Before adding tests: `cd server; npm.cmd test` -> 7 passed, 0 failed.
  - After adding adapted tests to `server/tests/validation.test.js`:
    - `cd server; npm.cmd test` -> **11 passed, 0 failed** (148.9ms).
    - `cd server; npm.cmd run test:api` -> **10 passed, 0 failed** (1453.4ms).
    - `cd client; npm.cmd test` -> **4 passed, 0 failed** (2314.2ms).
    - `cd client; npm.cmd run build` -> **Succeeded** (1.26s).
- Changes accepted / rejected and reasoning:
  - **Accepted (adapted):** Added 4 consolidated, non-duplicative tests to `server/tests/validation.test.js` covering non-string/whitespace/wrong-case `status`, non-string/empty/ISO-timestamp `appliedDate`, non-space whitespace in `company`/`role`, and `JSON.parse` `__proto__`/`constructor` own-property safety + `Object.create` inherited-property check in `partial` mode.
  - **Rejected:**
    1. Code0's broken `result.data.__proto__ === undefined` / `constructor === undefined` assertions (replaced with `Object.hasOwn(...) === false` and `{}.polluted === undefined`).
    2. Changing `status` to trim whitespace, case-fold, or split error messages (preserved strict exact-match enum validation).
    3. Adding an arbitrary year-range cap to `validDate` (preserved pure calendar-date validation; documented as intentional).
    4. Redundant duplicate test blocks (#2 and #3 overlapped; #10 duplicated `''` from #1).
- Final outcome and remaining issue: Validation suite expanded from 7 to 11 passing tests without altering `server/validation.js` semantics. Capture exact VS Code / `frigga.code0` extension versions locally when convenient.
- Evidence file (optional screenshot, sanitized diff or terminal log): `server/tests/validation.test.js` (lines 33–77).
- Commit hash (if committed): Recorded in Git checkpoint history.

### Activity C02
- Timestamp and Code0 version: 2026-12-16 ~02:27 IST (`frigga.code0` `2.3.2` in VS Code `1.151.0`).
- Goal and files inspected: Review Express API routes, Mongoose model, database connection, and error-handling middleware (`server/app.js`, `server/routes/applications.js`, `server/models/Application.js`, `server/validation.js`, `server/tests/api.test.js`).
- Exact prompt entered: *"Review: Express API Routes, Application Model, Database Connection, and Error Handling"* (run personally by Rangan Saha in Code0).
- Actual suggestion (short sanitized excerpt or summary):
  - Confirmed ObjectId validation (`400`), `application/json` check (`415`), centralized error handling (`CastError`, `ValidationError`, `MongoServerSelectionError`/`MongoNetworkError` -> `503`), and status filtering.
  - Claimed 4 "confirmed weaknesses":
    1. `POST` with empty `{}` allegedly passed `validateApplication({})` and led to a "misleading 201 success" (while simultaneously writing `errors.body = "Provide at least one field to update."`).
    2. `PATCH` with unchanged values returns `200`, recommending `Object.keys(data).length === 0` -> `400 "No fields to update."`.
    3. Lack of rate limiting.
    4. Missing integration tests for DB outage (`mongoose.disconnect()` -> `503`), concurrency, and `> 16kb` payload (`413`).
- What I independently checked and why (distinguishing personal vs automated verification):
  - **Personal verification (Rangan Saha):** Ran Code0 C02 in VS Code and captured exact Windows/VS Code/Code0/Node/npm/Git environment versions.
  - **Automated verification (Antigravity against live Express + isolated MongoDB test DB):**
    - `POST {}` returned **400** (`Invalid application.` with all 4 field errors), disproving Code0's contradictory claim of `201` / `errors.body`.
    - `PATCH` `{}` already returned **400** (`Provide at least one field to update.`), whereas `PATCH` with valid unchanged values returned **200** (required so saving an edit form without changing every field works idempotently).
    - `POST >16kb` JSON already returned **413** (`Request too large.`).
    - Disconnecting Mongoose (`await mongoose.disconnect()`) with `bufferCommands: false` actually threw **`MongoNotConnectedError` -> HTTP `500`**, NOT `MongoServerSelectionError` -> `503`! Code0's suggested disconnect test would have failed against the unpatched `app.js`.
- Actual command/test result:
  - Baseline probe before fix: `POST {}` -> `400`; `PATCH` unchanged -> `200`; `PATCH {}` -> `400`; `POST >16kb` -> `413`; `GET` after `mongoose.disconnect()` -> `500` (`MongoNotConnectedError`).
  - After patching `server/app.js` and updating tests:
    - `cd server; npm.cmd test` -> **13 passed, 0 failed**.
    - `cd server; npm.cmd run test:api` -> **14 passed, 0 failed** (includes `413` oversized body, `PATCH` unchanged `200`, disconnected `MongoNotConnectedError` -> `503`, and unreachable port `MongooseServerSelectionError` check).
    - `cd client; npm.cmd test` -> **7 passed, 0 failed**; `npm.cmd run build` -> **Succeeded**.
- Changes accepted / rejected and reasoning:
  - **Rejected:** Code0's `POST {}` fix and suggested Test 1 (false/contradictory; `POST {}` already returns `400` with 4 field errors).
  - **Rejected:** Rejecting valid unchanged `PATCH` payloads with `400` (preserved HTTP `200` for valid unchanged edits; empty `PATCH {}` is already rejected with `400`).
  - **Deferred as optional:** Rate limiting, retry logic, and health checks (not confirmed bugs for a local prototype).
  - **Accepted & adapted:** Added `MongoNotConnectedError` and `MongoNetworkTimeoutError` to `DB_UNAVAILABLE_ERRORS` in `server/app.js` so real disconnected/timeout failures return `503`, plus safe isolated tests in `server/tests/api.test.js` for `413`, unchanged `PATCH` `200`, `503` on disconnect, and unreachable MongoDB port without touching the normal dev database.
- Final outcome and remaining issue: Error middleware now handles disconnected Mongoose (`MongoNotConnectedError`) cleanly with `503`, and integration test coverage includes oversized payloads and DB unavailability. Two to three Code0 activities remain (`C03`, `C04`).
- Evidence file (optional screenshot, sanitized diff or terminal log): `server/app.js` (lines 10–37) and `server/tests/api.test.js`.
- Commit hash (if committed): Recorded in Git checkpoint history.

### Activity C03
- Timestamp and Code0 version: 2026-12-16 ~03:33 IST (`frigga.code0` `2.3.2` in VS Code `1.151.0`).
- Goal and files inspected: Review `client/src/App.jsx`, `client/src/api.js`, `client/src/Dashboard.jsx`, and `server/routes/applications.js` (`DELETE` contract) for save/reload failure handling, request race conditions, stale dashboard display, and empty-body response handling.
- Exact prompt entered: Code0 C03 review of `client/src/App.jsx`, `client/src/api.js`, and `client/src/Dashboard.jsx` (run personally by Rangan Saha in VS Code).
- Actual suggestion (short sanitized excerpt or summary):
  1. `App.load` catches errors internally without rethrowing, while `submit()` and `confirmDelete()` clear state and set plain `"Application saved/updated/deleted."` before `await load(...)`, and `Dashboard.jsx` only displays an error when `applications.length === 0`—leaving cached stale KPIs displayed when a reload fails.
  2. Overlapping `load()` calls have no request sequencing or `AbortController` (last-to-resolve wins, first finisher sets `loading = false`), and `Show all statuses` could race a post-mutation `load(statusFilter)` using an old closure filter.
  3. `api.request` throws `'Unexpected API response.'` when `body === null` even on `response.ok` HTTP `204`, which would break a `204` `DELETE` response.
- What I independently checked and why (distinguishing personal vs automated verification):
  - **Personal verification (Rangan Saha):** Executed Code0 C03 review in VS Code `1.151.0`.
  - **Automated verification (Antigravity):**
    - Verified `server/routes/applications.js` `DELETE /:id` returns **`200 JSON`** (`{ message: 'Application deleted.', _id }`), classifying Finding 3 (`204` handling) as a **latent compatibility issue** rather than an existing bug against the backend.
    - Verified Findings 1 and 2 directly in `client/src/App.jsx`, `client/src/api.js`, and `client/src/Dashboard.jsx`.
    - **Design refinement on Finding 1:** Instead of retaining typed form values after a *successful* `POST`/`PATCH` (which could tempt duplicate re-submission), cleared `form`/`editingId` once the write succeeds, suppressed the unqualified success notice when `load()` fails, displayed a `refreshWarning` + Dashboard `"Stale data"` banner, and provided a **`Retry refresh`** button that retries only `GET` without repeating the mutation.
- Actual command/test result:
  - `cd server; npm.cmd test` -> **13 passed, 0 failed**.
  - `cd server; npm.cmd run test:api` -> **14 passed, 0 failed**.
  - `cd client; npm.cmd test` -> **16 passed, 0 failed** (added `api.test.js` `204`/`AbortSignal` test and `workflow.test.js` tests for create/edit/delete refresh failures + deferred-promise overlapping `load()` races).
  - `cd client; npm.cmd run build` -> **Succeeded** (`vite v7.3.8`, 34 modules, `935ms`).
- Changes accepted / rejected and reasoning:
  - **Accepted:** Separated mutation outcome from refresh outcome with `Retry refresh`, added stale dashboard banner/pill in `Dashboard.jsx`, added `loadSeqRef` + `AbortController` + `statusFilterRef` in `App.jsx` + `AbortSignal`/`AbortError` pass-through in `api.js`, and disabled `Show all statuses` while busy.
  - **Accepted (classified as latent compatibility):** Added `response.ok && (response.status === 204 || response.status === 205)` early `null` return in `api.js` while keeping strict `'Unexpected API response.'` rejection on non-JSON `200` responses.
  - **Adapted:** Cleared form/edit state after a confirmed backend write rather than keeping form data on refresh failure, preventing accidental duplicate submissions on retry.
- Final outcome and remaining issue: All 3 C03 findings resolved with automated regression tests; manual Chrome browser walkthrough remains pending personal execution.
- Evidence file (optional screenshot, sanitized diff or terminal log): `client/src/api.js`, `client/src/App.jsx`, `client/src/Dashboard.jsx`, `client/tests/api.test.js`, `client/tests/workflow.test.js`.
- Commit hash (if committed): `18208ea`.

### Activity C04
- Timestamp and Code0 version: 2026-12-16 ~03:55 IST (`frigga.code0` `2.3.2` in VS Code `1.151.0`).
- Goal and files inspected: Independently verify Code0's C04 security and duplicate-detection review against `server/middleware/auth.js`, `server/routes/auth.js`, `server/routes/applications.js`, `server/models/Application.js`, `client/src/api.js`, and `server/tests/api.test.js`.
- Exact prompt entered: Code0 C04 security & duplicate-detection review in VS Code (run personally by Rangan Saha; Code0 reviewed `server/routes/applications.js` without inspecting `middleware/auth.js`, `routes/auth.js`, or `client/src/api.js`).
- Actual suggestion (short sanitized excerpt or summary):
  1. Claimed `requireCsrf` might fail if it checked a custom header not sent by standard HTML `<form>` submissions, suggesting hidden `<input name="_csrf">` fields.
  2. Claimed JWT cookies lacked `HttpOnly`, `Secure`, and `SameSite=Strict` flags (not visible in the single inspected route file).
  3. Claimed `findDuplicateApplication` omitting `status` lets the same user create two identical `(company, role, appliedDate)` records with different statuses (`"Applied"` vs `"Rejected"`), suggesting adding `status` to the uniqueness check/index.
- What I independently checked and why (distinguishing personal vs automated verification):
  - **Personal verification (Rangan Saha):** Executed Code0 C04 in VS Code `1.151.0`.
  - **Automated verification (Antigravity):**
    - **Finding 1 (CSRF):** Inspected `server/middleware/auth.js` (`requireCsrf`) and `client/src/api.js` (`requestUrl`). InternTrack is a React SPA using `fetch`, NOT native HTML `<form method="POST">` submissions. A custom `X-CSRF-Token` header matching the `interntrack_csrf` cookie via `timingSafeEqual` cannot be forged by cross-site HTML forms. Switching to hidden `<input name="_csrf">` fields was unnecessary and rejected.
    - **Finding 2 (JWT cookies):** Inspected `setAuthCookies`, `isSecureCookie`, and `clearAuthCookies` in `server/middleware/auth.js`. `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Max-Age=604800` (7 days) are already set, `Secure` is enforced when `NODE_ENV=production` (unless `COOKIE_SECURE=false`), and logout clears both cookies. Kept `SameSite=Lax` (rather than `Strict`) so top-level navigation preserves sessions while blocking cross-site mutations alongside CSRF checks.
    - **Finding 3 (Duplicate logic error):** Code0's reasoning was inverted. Because `status` is **excluded** from `{ userId, companyNormalized, roleNormalized, appliedDate }`, submitting `"Applied"` and then `"Rejected"` for the same user, company, role, and date already collides on the same key and returns **`409 Conflict`**. Adding `status` to the unique index would have *introduced* the duplicate bug Code0 warned against.
- Actual command/test result:
  - Added explicit regression tests in `server/tests/api.test.js` for: mismatched `X-CSRF-Token` (`403`) on `PATCH`/`DELETE`, `Set-Cookie` attributes (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=604800`, and `Secure` in `NODE_ENV=production`), cross-status `409` duplicate rejection (`"Applied"` vs `"Rejected"`), same-record status editing (`200`), and cross-user independence.
  - `cd server; npm.cmd test` -> **15 passed, 0 failed**.
  - `cd server; npm.cmd run test:api` -> **13 passed, 0 failed**.
  - `cd client; npm.cmd test` -> **18 passed, 0 failed**; `cd client; npm.cmd run build` -> **Succeeded** (`876ms`).
- Changes accepted / rejected and reasoning:
  - **Rejected all 3 Code0 change recommendations** (kept custom-header double-submit CSRF, kept `SameSite=Lax` + production `Secure` cookie flags, and preserved status-free per-user unique index).
  - **Accepted verification discipline:** Added explicit automated tests for every claim to prove the behavior empirically.
- Final outcome and remaining issue: All C01–C04 Code0 activities complete and verified. Manual Chrome walkthrough and screenshots remain pending personal execution.
- Evidence file (optional screenshot, sanitized diff or terminal log): `server/middleware/auth.js`, `server/routes/applications.js`, `server/tests/api.test.js`.
- Commit hash (if committed): Recorded in M6 local checkpoint.

## Complete this record for each task

Copy this section 3–5 times and fill in after actual Code0 use. A verified decision to reject an incorrect suggestion is a valid outcome; do not force unnecessary changes.

### Activity [C01–C04]
- Timestamp and Code0 version:
- Goal and files inspected:
- Exact prompt entered:
- Actual suggestion (short sanitized excerpt or summary):
- What I independently checked and why:
- Actual command/test result:
- Changes accepted / rejected and reasoning:
- Final outcome and remaining issue:
- Evidence file (optional screenshot, sanitized diff or terminal log):
- Commit hash (if committed):

## Reflection (completed after C01–C04)

Code0 (`frigga.code0` `2.3.2`) was genuinely useful for surfacing edge-case checklists and catching real client-side resilience gaps during **C03** (reload failures masked as plain success, stale cached dashboard counts, overlapping `load()` request races, and latent HTTP `204` empty-body handling). However, independent verification against the actual source code and Node/JavaScript behavior was essential across every activity:

- **C01:** Caught that Code0's suggested `__proto__` and `constructor` assertions (`=== undefined`) fail on normal JS objects because those properties are inherited from `Object.prototype`, and rejected unnecessary changes to strict enum/date rules while keeping adapted boundary tests.
- **C02:** Disproved Code0's contradictory claim that `POST {}` returned `201` (it already returned `400`) and rejected breaking idempotent `PATCH` saves, while independently discovering a real `MongoNotConnectedError` -> `500` gap when Mongoose is disconnected with `bufferCommands: false` and fixing it to `503`.
- **C03:** Confirmed all three React/fetch defects, verified the backend `DELETE` `200 JSON` contract, and adapted the fix so a confirmed mutation clears the form and exposes a `Retry refresh` action instead of risking duplicate submissions.
- **C04:** Caught three context-blind / logically inverted suggestions (HTML `<form>` hidden CSRF fields on a React `fetch` SPA, unverified cookie complaints, and an inverted duplicate-index suggestion that would have weakened duplicate prevention), rejecting all three while adding automated tests proving the actual security and uniqueness guarantees.

Overall, treating AI output as an untrusted review to verify against running code, tests, and specifications substantially improved both code reliability and my independent understanding of the codebase.
