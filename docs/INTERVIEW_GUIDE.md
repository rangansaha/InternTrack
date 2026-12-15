# InternTrack Interview Preparation Guide

## 3-Minute Live Demonstration Script

- **0:00–0:30 — Problem & Stack Overview:**
  "InternTrack is a MERN internship application tracker built with React 19 + Vite, Express 5, and MongoDB + Mongoose 8. I kept the architecture intentionally simple and modular—no unnecessary Redux/chart bloat—with explicit server-side validation, automated unit/MongoDB integration/React workflow tests, and per-user authentication."
- **0:30–1:10 — Auth, Security & User Isolation:**
  Show the Sign in / Create account view (`AuthPanel`), toggle password visibility, and log in as a fictional user. Point out `Signed in as ...` in the header and explain in one sentence: "Passwords are hashed with `bcryptjs` (enforcing the 72-byte ceiling), sessions use `HttpOnly` `SameSite=Lax` JWT cookies paired with double-submit `X-CSRF-Token` headers, and every database query is scoped to `req.user._id`."
- **1:10–2:05 — Create, Duplicate Protection & Assessment Reminders:**
  Add a fictional application with an assessment deadline due today or tomorrow; show the **Due today / Upcoming / Overdue** reminder badges and Dashboard updating immediately. Try adding the same company/role/date with different spacing and casing (`"  nova  lantern labs "`): show the HTTP `409` error backed by the per-user partial unique index, while noting that repeat applications on *different* dates are intentionally allowed.
- **2:05–2:45 — Filtering, Edit/Delete, Dashboard & CSV Export:**
  Filter the table by status (`Interview`), highlighting that the Dashboard KPIs (`Total`, status counts, `Offer rate = Offers / Total × 100`, Status Distribution & Activity Over Time SVG charts) still reflect **all** applications. Click **Edit** to clear a deadline and save, demonstrate the native `<dialog>` delete confirmation, and click **Export CSV** (highlighting UTF-8 BOM for Excel and formula-injection neutralization).
- **2:45–3:00 — Testing & AI Review Discipline:**
  Mention the automated test pyramid (15 server validation tests, 13 real-MongoDB integration/auth/concurrency tests on isolated random DBs, and 18 client React workflow/CSV/dashboard tests) and how you used Code0 critically—catching false positives as well as real bugs like `MongoNotConnectedError` and reload-race handling.

---

## 30 Likely Interview Questions & Answers

### Architecture & MERN Basics
1. **Why did you separate `server/app.js` from `server/index.js`?**
   `index.js` validates env vars, connects to MongoDB, ensures indexes, and binds port `5000`, while `app.js` exports `createApp()`. That lets integration tests mount the exact same Express middleware on ephemeral port `0` (`app.listen(0)`) and customize `authRateLimitMax` without starting a production listener.
2. **Why store `appliedDate` and `assessmentDueDate` as `YYYY-MM-DD` strings instead of `Date` timestamps?**
   A UTC `Date` timestamp (e.g., `2026-12-16T00:00:00Z`) shifts backward a day in negative UTC offsets or causes `toISOString().slice(0, 10)` to lag behind local midnight (e.g., 12:30 AM IST). Storing `YYYY-MM-DD` strings validated with UTC round-trip checking (`validDate`) and comparing against local calendar getters (`getLocalTodayDate`) eliminates timezone day-shift bugs.
3. **Why did you choose Express 5 and what does it simplify in `routes/`?**
   Express 5 automatically forwards rejected promises from `async` route handlers to the centralized error middleware in `server/app.js`, eliminating repetitive `try/catch` boilerplate in every route.
4. **Why avoid Redux/Zustand on the frontend?**
   The UI has a single authenticated workspace with straightforward server-fetched state. Standard React hooks (`useState`, `useEffect`, `useRef`) plus a clean `api.js` client keep the bundle small (`~251 KB` JS) and easy to trace without over-engineering.
5. **How does the Vite proxy work locally, and how would deployment differ?**
   `client/vite.config.js` forwards `/api` requests from `127.0.0.1:5173` to `http://127.0.0.1:5000`, so cookies and requests are same-origin without permissive CORS. In production, you'd place both behind a reverse proxy (Nginx/Cloudflare) or configure strict origin CORS + `COOKIE_SECURE=true` over HTTPS.

### Validation & Database Design
6. **Why validate on the server if HTML inputs already have `required` and `maxLength`?**
   Client HTML attributes only help UX; anyone can send arbitrary JSON via `curl` or PowerShell. `server/validation.js` checks `typeof === 'string'` before `.trim()` (preventing type crashes), enforces enum/date validity, and allowlists only permitted fields so callers cannot inject `_id`, `userId`, or `createdAt`.
7. **Why did `validDate` use both a regex and a `Date` round-trip check?**
   A regex like `^\d{4}-\d{2}-\d{2}$` passes impossible dates such as `2026-02-30` or `2026-02-29` (non-leap year). Parsing in UTC and verifying `date.toISOString().slice(0, 10) === value` rejects JS `Date` overflow (where Feb 30 silently rolls into March).
8. **Why use `Object.hasOwn(body, field)` in partial `PATCH` validation?**
   It ignores inherited prototype properties (like `toString`, `constructor`, or prototype chain properties) so partial updates only consider fields actually present on the parsed payload.
9. **How does duplicate detection protect against concurrent requests?**
   Application-level `findOne` checks handle friendly early `409` responses, while the MongoDB partial unique compound index `unique_user_normalized_application` on `{ userId, companyNormalized, roleNormalized, appliedDate }` enforces uniqueness atomically at the database layer—mapping `E11000` (`err.code === 11000`) to `409 Conflict`.
10. **Why exclude `status` from the unique index, and why include `appliedDate`?**
    Excluding `status` ensures a user cannot create two entries for the same application on the same date just by changing status (`"Applied"` vs `"Interview"`). Including `appliedDate` intentionally allows re-applying to the same company and role in a different hiring cycle/date.
11. **Why use a `partialFilterExpression` on the unique index?**
    Two reasons: (a) pre-M5 legacy records missing `userId` stay safely outside the index without breaking startup or getting deleted; (b) if two pre-existing legacy duplicates exist, one holds the index slot while the other stays unindexed and preserved safely without deletion.
12. **How can pre-M5 unowned records be migrated safely without guessing ownership?**
    Via the explicit CLI tool `server/scripts/migrate-legacy-owner.js` (`--email <user> [--apply]`), which defaults to dry-run, verifies the registered user exists, assigns non-conflicting records, and skips duplicate conflicts without deleting them.

### Authentication & Security
13. **Why store JWTs in `HttpOnly` cookies instead of `localStorage`?**
    Any JavaScript (including an injected XSS script) can read `localStorage`, whereas `HttpOnly` cookies cannot be read via `document.cookie`, preventing direct token exfiltration.
14. **If `HttpOnly` prevents JS from reading the JWT, how did you protect against CSRF?**
    Double-submit cookie pattern + `SameSite=Lax`: login/register sets a non-HttpOnly `interntrack_csrf` cookie, `client/src/api.js` echoes it in the `X-CSRF-Token` header on mutations, and `requireCsrf` checks equality using `crypto.timingSafeEqual`. Cross-site forms cannot read the cookie or send custom headers.
15. **Why `SameSite=Lax` instead of `SameSite=Strict`?**
    `SameSite=Strict` strips cookies even when clicking a legitimate top-level link into the app, which surprises users. `SameSite=Lax` preserves top-level navigation while blocking cross-site `POST`/`PATCH`/`DELETE` requests, paired with `X-CSRF-Token` verification.
16. **Why enforce a 72-byte maximum password length?**
    Bcrypt hashes at most 72 UTF-8 bytes and silently truncates anything longer. Checking `Buffer.byteLength(password, 'utf8') <= 72` prevents surprising silent truncation, especially for multi-byte Unicode characters.
17. **Why return generic `"Invalid email or password."` on login failures?**
    Returning `"Email not found"` vs `"Wrong password"` leaks which emails are registered (user enumeration). Returning `401` with an identical message for both cases prevents enumeration.
18. **Why return `404` instead of `403` when User B tries to edit/delete User A's application ID?**
    Scoping queries with `{ _id: req.params.id, userId: req.user._id }` returns `404` when absent or owned by someone else, preventing ID probing (`403` would confirm to an attacker that the `_id` exists for another user).
19. **Why set `select: false` AND a `toJSON` transform on `passwordHash`?**
    Defense in depth: `select: false` excludes `passwordHash` from normal Mongoose queries unless `.select('+passwordHash')` is explicitly requested (during login), and `toJSON` ensures even a freshly created `User` document never serializes `passwordHash`.
20. **How did you avoid hardcoded secrets and prevent startup with weak config?**
    `getJwtSecret()` in `server/middleware/auth.js` throws if `JWT_SECRET` is missing or under 32 characters, and `server/index.js` calls it before binding the HTTP port. Secrets live only in gitignored `server/.env`.

### Frontend, Resilience & Data Export
21. **How did you fix overlapping `load()` request race conditions?**
    Each `load()` increments `loadSeqRef`, captures `sessionEpochRef`, aborts any previous `AbortController`, and checks both refs before updating state or clearing `loading`. An older request finishing late cannot overwrite newer filter results or clear `loading` prematurely.
22. **How do you prevent User A's pending request from leaking into User B's view?**
    Logging out or authenticating increments `sessionEpochRef`, aborts active fetch controllers, and calls `resetWorkspaceState()`. Even if a slow promise resolves afterward, its `startEpoch !== sessionEpochRef.current` check discards the payload.
23. **How do you handle a mutation (`POST`/`PATCH`/`DELETE`) that succeeds when the subsequent list reload fails?**
    Clearing the form/dialog once the write succeeds avoids tempting a duplicate re-submit, suppressing `"Application saved."`, displaying a `refreshWarning` banner + Dashboard `Stale data` badge, and offering a **Retry refresh** button that retries `GET` only.
24. **Why keep Dashboard statistics independent of the table's active status filter?**
    Filtering the table to `Interview` is for inspecting interviews; the Dashboard summarizes the entire portfolio (including Offer rate `Offers / Total × 100`). `App.jsx` maintains `allApplications` separately from filtered `applications` so metrics and CSV export always reflect all user records.
25. **Why build custom SVG/CSS charts instead of installing Recharts?**
    React 19 compatibility without peer conflicts, zero extra bundle weight, direct accessibility control (`role="img"`, `<title>`, semantic bars), and pure unit-testable data transformations (`computeDashboardStats`).
26. **How does CSV export protect Microsoft Excel users?**
    `client/src/csv.js` prepends a UTF-8 BOM (`\uFEFF`) so Excel renders UTF-8 properly, escapes commas/quotes/newlines per RFC 4180, strips internal `_id`/normalized fields, and prefixes leading `=`, `+`, `-`, `@`, `\t`, `\r` (and space-prefixed triggers) with `'` to neutralize CSV formula injection.
27. **Why use the native HTML `<dialog>` element for delete confirmation?**
    `dialog.showModal()` provides top-layer rendering, `::backdrop`, background `inert` behavior, focus trapping, `Esc` dismissal, and automatic focus return to the trigger button—with safe `Cancel` button `autoFocus`.

### Testing & AI Engineering Judgment
28. **How do your MongoDB integration tests run safely without touching development data?**
    `server/tests/api.test.js` generates a random database name (`interntrack_test_<uuid>`), connects Mongoose to that isolated DB, runs real HTTP requests against `app.listen(0)`, and drops only that temporary DB in `t.after()`.
29. **What real defect did you uncover while testing Mongoose DB unavailability?**
    With `bufferCommands: false` on schemas, `mongoose.disconnect()` threw `MongoNotConnectedError` (previously mapped to `500`), not `MongoServerSelectionError`. Adding `MongoNotConnectedError` and `MongoNetworkTimeoutError` to `DB_UNAVAILABLE_ERRORS` in `server/app.js` fixed it to return `503`.
30. **Give an example of when you rejected an AI review suggestion and why.**
    In Code0 C04, Code0 suggested including `status` in the unique index claiming omitted `status` allowed duplicates, and suggested hidden `<input name="_csrf">` fields. I proved both wrong against the actual code: omitting `status` is precisely what blocks cross-status duplicates (`409`), and custom `X-CSRF-Token` headers on a React `fetch` SPA are stronger against cross-site form forgery than hidden HTML inputs.
