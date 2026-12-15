# Manual Test Checklist & Screenshot Guide

Use this checklist to personally verify InternTrack end-to-end in Google Chrome on Windows 11 before publishing or submitting. Use **fictional data only** (never personal credentials or real emails).

## Prerequisites

1. Confirm MongoDB service is running (`Get-Service MongoDB`).
2. Start backend (`cd server; npm.cmd run dev`) -> `API ready at http://127.0.0.1:5000`.
3. Start frontend (`cd client; npm.cmd run dev`) -> open `http://127.0.0.1:5173`.

---

## Chrome Walkthrough Checklist

### A. Authentication & Session (M5)
- [ ] **M01 — Auth gate:** Opening `http://127.0.0.1:5173` signed out displays the **Sign in to InternTrack** card (dashboard and applications are hidden).
- [ ] **M02 — Password toggle:** Click **Show** on the password field; confirm characters become visible and button reads **Hide** (`aria-pressed="true"`).
- [ ] **M03 — Registration validation:** Switch to **Create account**; submit a 5-character password and verify inline error (`at least 8 characters`).
- [ ] **M04 — Register User A:** Register fictional user `Alice Candidate` (`alice.demo@example.com`, strong 8+ char password). Confirm header shows `Signed in as Alice Candidate` and Dashboard shows `0` total / `0.0%`.
- [ ] **M05 — Session restore:** Refresh the page (`F5`); confirm Alice stays signed in via `GET /api/auth/me` (check DevTools Network tab; confirm password hash is never in responses).
- [ ] **M06 — Duplicate email & bad login:** Log out, try registering `alice.demo@example.com` again (`409` error), try logging in with wrong password (`Invalid email or password.`), then sign back in as Alice.

### B. CRUD, Validation, Filtering & Duplicate Prevention (M1–M3)
- [ ] **M07 — Create with deadline:** Add `Nova Lantern Labs (fictional)`, `Backend Intern`, `Assessment`, `2026-12-16`, and assessment deadline = **today's local date**. Confirm `Application saved.` appears, Dashboard updates (`Total 1`, `Assessment 1`), and **In-app assessment reminders** shows **Due today**.
- [ ] **M08 — Overdue & upcoming indicators:** Add `Orbit Pebble Studio (fictional)`, `React Intern`, `Interview`, `2026-12-15`, deadline = **yesterday** -> **Overdue** badge. Add `Kestrel Cloud (fictional)`, `Data Intern`, `Applied`, `2026-12-14`, deadline = **3 days from now** -> **Upcoming** badge.
- [ ] **M09 — Duplicate detection (`409`):** Try adding `  nova   lantern labs (fictional) `, `BACKEND INTERN`, `Rejected`, `2026-12-16`. Confirm HTTP `409` error banner appears and form keeps your typed values.
- [ ] **M10 — Repeat application on different date:** Change application date to `2026-12-01` for `Nova Lantern Labs (fictional)` / `Backend Intern` and save -> succeeds (`201`).
- [ ] **M11 — Edit & clear deadline:** Click **Edit** on a row, change status to `Offer`, click **Clear** next to assessment deadline, and click **Save changes**. Confirm `Application updated.`, `Offer` count updates, Offer rate updates (`Offers / Total × 100`), and deadline resets to `—`.
- [ ] **M12 — Status filter & Dashboard independence:** Select `Interview` in the Status filter dropdown. Confirm the table shows only `Interview` rows while the Dashboard **Total** and **Offer rate** still reflect **all** of Alice's applications.
- [ ] **M13 — Delete confirmation dialog:** Click **Delete** -> verify modal opens with **Cancel** focused -> press `Esc` or click **Cancel** (row remains). Click **Delete** -> **Confirm delete** -> row removed and persisted across page reload.

### C. CSV Export & User Isolation (M4–M5)
- [ ] **M14 — CSV export:** With `Interview` filter active, click **Export CSV**. Confirm downloaded filename is `interntrack-applications-YYYY-MM-DD.csv` and verify it contains **all** of Alice's applications (not just filtered rows), with **no** `_id` or normalized columns.
- [ ] **M15 — Formula-injection & Excel test:** Create a fictional record named `=SUM(1,2), "Labs"`, export CSV, and open in Microsoft Excel or Notepad. Confirm the cell is prefixed with `'` (`'=SUM(1,2), "Labs"`) and UTF-8 characters render cleanly without executing formulas.
- [ ] **M16 — Cross-user isolation:** Log out as Alice (confirm dashboard/table disappear immediately). Register `Bob Candidate` (`bob.demo@example.com`). Confirm Bob sees `0` applications, can create his own `Nova Lantern Labs (fictional)` record for `2026-12-16`, and Bob's CSV export contains only Bob's data.

### D. Resilience & Mobile Layout
- [ ] **M17 — Refresh failure recovery:** Stop the backend (`Ctrl+C`), click **Refresh**, confirm error banner with **Retry refresh** appears, and if cached rows existed, Dashboard displays the **Stale data** badge. Restart backend and click **Retry refresh** -> recovers cleanly.
- [ ] **M18 — Mobile responsive check:** In Chrome DevTools (`F12` -> Toggle Device Toolbar, `390x844`), verify Dashboard KPI cards, charts, form, and table stack/scroll cleanly without clipped buttons or broken horizontal page layout.

---

## How to Capture Genuine Screenshots

Only capture real screenshots from your running local app using **fictional data**. Never include `server/.env`, tokens, passwords, or real personal emails.

1. Open `http://127.0.0.1:5173` in Chrome at ~1280×800 (and optionally ~390×844 for mobile).
2. Press `Win + Shift + S` (Windows Snipping Tool) to capture:
   - `docs/screenshots/auth-screen.png` — Sign in / Create account view (password hidden).
   - `docs/screenshots/dashboard-and-reminders.png` — Authenticated Dashboard (KPI cards, Offer rate, Status Distribution + Activity charts, In-app Assessment Reminders, and Applications table with fictional records).
   - `docs/screenshots/duplicate-or-validation-error.png` — Validation or `409` duplicate alert state, or the native `<dialog>` delete confirmation modal.
3. Save the `.png` files inside `docs/screenshots/` and embed them in `README.md` (`![Dashboard](docs/screenshots/dashboard-and-reminders.png)`) before your final GitHub push.
