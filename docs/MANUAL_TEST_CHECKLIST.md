# Manual Test Checklist & Results

Personal Chrome verification completed on **2026-12-16** on Windows 11 (`http://127.0.0.1:5173`) using fictional accounts (`Alex Morgan`, `alex@example.com`, `student@example.com`) and fictional internship records only.

## Verified Results

### A. Authentication & Session (M5)
- [x] **M01 — Auth gate:** Unauthenticated access to `http://127.0.0.1:5173` rendered the `Sign in to InternTrack` card with dashboard/applications hidden ([02-login.png](screenshots/02-login.png)). *(Note: the single `401` on initial `GET /api/auth/me` is expected REST behavior for an unauthenticated session check.)*
- [x] **M02 — Password toggle:** Verified **Show** / **Hide** password toggle on auth forms ([01-register.png](screenshots/01-register.png), [02-login.png](screenshots/02-login.png)).
- [x] **M03 — Registration validation & duplicate email:** Verified registration form and duplicate email rejection (`409` `"An account with this email already exists."`, field error `"Email is already registered."`) ([14-duplicate-email.png](screenshots/14-duplicate-email.png)).
- [x] **M04 — Register & sign in:** Registered demo account `Alex Morgan` and confirmed header displays `Signed in as Alex Morgan` alongside `Logout` ([03-dashboard.png](screenshots/03-dashboard.png), [16-error-recovery.png](screenshots/16-error-recovery.png)).
- [x] **M05 — Session restore:** Confirmed session restoration via `GET /api/auth/me` on page load/reload.
- [x] **M06 — Invalid login error:** Verified generic `Invalid email or password.` alert on bad credentials ([13-invalid-login.png](screenshots/13-invalid-login.png)).

### B. CRUD, Validation, Filtering & Duplicate Prevention (M1–M3)
- [x] **M07 — Create & deadline reminders:** Added fictional records (`Blue Finch Digital`, `Cloud Maple Systems`, `Pixel Grove Technologies`, `Orbit Pebble Studio`, `Nova Lantern Labs`) with optional assessment deadlines ([04-applications.png](screenshots/04-applications.png)).
- [x] **M08 — Overdue, due today & upcoming indicators:** Verified `Overdue: 1 day overdue`, `Due today: Due today`, and `Upcoming: Due in 2 days` reminder badges and summary banner ([05-reminders.png](screenshots/05-reminders.png)).
- [x] **M09 — Duplicate detection (`409`):** Submitted normalized duplicate `nova lantern labs` / `backend intern` / `2026-12-12` and confirmed `409` alert `"An application for this company, role, and application date already exists."` while form retained input ([08-duplicate-validation.png](screenshots/08-duplicate-validation.png)).
- [x] **M10 — Server input validation (`400`):** Submitted empty/whitespace `Company` and verified `"Invalid application."` + `"Enter 1–100 characters."` field message ([09-input-validation.png](screenshots/09-input-validation.png)).
- [x] **M11 — Edit application:** Loaded `Cloud Maple Systems` into `Edit application` mode (`Save changes`, `Cancel edit`, highlighted table row) and saved updates ([06-edit-application.png](screenshots/06-edit-application.png)).
- [x] **M12 — Status filter & Dashboard independence:** Filtered table to `Interview` (`2 matching "Interview" (5 total) · newest first`) while Dashboard continued displaying all `5` applications ([07-status-filter.png](screenshots/07-status-filter.png), [03-dashboard.png](screenshots/03-dashboard.png)).
- [x] **M13 — Delete confirmation dialog:** Opened native `<dialog>` confirmation modal for `Blue Finch Digital` (`Cancel` / `Confirm delete`) and deleted record cleanly ([10-delete-confirmation.png](screenshots/10-delete-confirmation.png), reflected by count drop from `5` to `4` in [16-error-recovery.png](screenshots/16-error-recovery.png)).

### C. Dashboard, CSV Export & User Isolation (M4–M5)
- [x] **M14 — Dashboard metrics & charts:** Verified Total (`5` -> `4`), per-status counts, Upcoming/Overdue counts, Offer rate (`20.0%` -> `25.0%` with formula shown), Status Distribution chart, and chronological Activity Over Time SVG chart ([03-dashboard.png](screenshots/03-dashboard.png), [16-error-recovery.png](screenshots/16-error-recovery.png)).
- [x] **M15 — CSV export in Microsoft Excel:** Exported `interntrack-applications-2026-12-16.csv` containing all rows (`Company`, `Role`, `Status`, `Application Date`, `Assessment Deadline`) without `_id` or normalized columns and opened cleanly in Microsoft Excel ([11-csv-export.png](screenshots/11-csv-export.png)). *(Spreadsheet formula-injection payloads `=`, `+`, `-`, `@` are additionally verified in `client/tests/csv.test.js`.)*
- [x] **M16 — User isolation:** Confirmed single-user private scope under `Alex Morgan` in Chrome; cross-user isolation (`404` on foreign `_id`, isolated CSV/dashboard, and stale-fetch cancellation) is verified in `server/tests/api.test.js` and `client/tests/workflow.test.js`.

### D. Error Recovery, Mobile Responsiveness & Favicon
- [x] **M17 — Initial HTTP 500 & recovery:** Encountered an initial `Request failed (500). Check the backend.` banner on session check (root cause unknown; [15-server-error.png](screenshots/15-server-error.png)) and recovered cleanly via `Retry connection` to the full Dashboard ([16-error-recovery.png](screenshots/16-error-recovery.png)).
- [x] **M18 — Mobile responsiveness (`390 × 844`) & favicon retest:** Initial iPhone 12 Pro (`390 × 844`) test surfaced horizontal viewport overflow, clipped header/auth/dashboard cards, and a `favicon.ico` 404. After fixing grid/flex `min-width: 0`, `minmax(0, 1fr)` mobile tracks, proportional SVG chart scaling, and adding `favicon.svg` + `favicon.ico`, Chrome retest at `390 × 844` passed cleanly with zero horizontal overflow, visible InternTrack favicon, and a clean console ([17-mobile-view.png](screenshots/17-mobile-view.png)).
- [x] **M19 — Local terminal test suite verification:** Executed `npm.cmd test`, `npm.cmd run test:api`, client tests, and `vite build` locally in VS Code terminal ([18a-server-tests.png](screenshots/18a-server-tests.png), [18b-server-tests.png](screenshots/18b-server-tests.png), [18c-server-tests.png](screenshots/18c-server-tests.png)).
