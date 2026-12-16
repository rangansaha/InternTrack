# Screenshots & Verification Evidence

All screenshots below were captured locally on Windows 11 using fictional companies and demo accounts only.

| File | Coverage |
|---|---|
| [01-register.png](01-register.png) | Registration screen (`Create account` tab, password rules & visibility toggle) |
| [02-login.png](02-login.png) | Login screen (`Sign in` tab) |
| [03-dashboard.png](03-dashboard.png) | Dashboard summary KPIs, Offer rate (`20.0%`), Status Distribution, and Activity Over Time charts |
| [04-applications.png](04-applications.png) | Application creation form, In-app assessment reminders, and Applications table |
| [05-reminders.png](05-reminders.png) | Assessment reminder indicators (`Overdue`, `Due today`, `Upcoming`) |
| [06-edit-application.png](06-edit-application.png) | Edit application mode (`Save changes`, `Cancel edit`, highlighted row) |
| [07-status-filter.png](07-status-filter.png) | Server-backed status filtering (`Interview` selected, `2 matching "Interview" (5 total)`) |
| [08-duplicate-validation.png](08-duplicate-validation.png) | Duplicate detection (`409 Conflict`) on normalized company/role/date while preserving form input |
| [09-input-validation.png](09-input-validation.png) | Server-side input validation (`Invalid application.`, `Enter 1–100 characters.`) |
| [10-delete-confirmation.png](10-delete-confirmation.png) | Native `<dialog>` delete confirmation modal |
| [11-csv-export.png](11-csv-export.png) | Exported `interntrack-applications-2026-12-16.csv` opened in Microsoft Excel (UTF-8 BOM, no IDs) |
| [13-invalid-login.png](13-invalid-login.png) | Generic `Invalid email or password.` login error |
| [14-duplicate-email.png](14-duplicate-email.png) | Duplicate email registration error (`409`) |
| [15-server-error.png](15-server-error.png) | Initial HTTP `500` error state on session check with `Retry connection` button (recovered; root cause unknown) |
| [16-error-recovery.png](16-error-recovery.png) | Clean recovery after retry showing updated Dashboard (`4` saved, `25.0%` Offer rate) |
| [17-mobile-view.png](17-mobile-view.png) | Responsive retest at iPhone 12 Pro (`390 × 844`) after CSS & favicon fixes (zero horizontal overflow, clean console) |
| [18a-server-tests.png](18a-server-tests.png) | Server validation unit tests (`15/15` passed) |
| [18b-server-tests.png](18b-server-tests.png) | Server real MongoDB auth & API tests (`13/13` passed) |
| [18c-server-tests.png](18c-server-tests.png) | Client unit & React workflow tests (`18/18` passed) and Vite production build (`2.31s`) |
