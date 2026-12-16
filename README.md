<div align="center"><img src="client/public/favicon.svg" alt="InternTrack logo" width="88" height="88" />InternTrack
Track smarter. Stay organized. Land your next opportunity. 🚀
Your personal career workspace, built with the MERN stack.

Manage internship applications, stay ahead of assessment deadlines, and turn your job search into actionable insights — all in one place.











📋 Track applications · ⏰ Manage deadlines · 📊 Visualize progress · 🔐 Keep records private

Features · Quick start · Architecture · Testing · Code0 experience
</div> 
<div align="center"><sub>Real local application screenshot • Fictional data only • Windows 11</sub></div>🌟 About the project
Applying to internships across multiple platforms can quickly become difficult to manage. Spreadsheets get messy, duplicate entries creep in, and assessment deadlines are easy to miss.

InternTrack solves that problem with a centralized, authenticated workspace for recording applications, tracking recruitment stages and measuring progress. It was developed for the Frigga Cloud Software Developer Intern technical assessment, with a focus on maintainable architecture, practical functionality, independent verification and documented AI-assisted development.
This project tracks applications; it does not automatically apply for jobs. It runs locally and uses fictional demonstration records.

✨ Features
Feature	What it does
📋 Application management	Create, view, edit and delete internship records, with confirmation before deletion.
🎯 Status filtering	Filter applications by Applied, Assessment, Interview, Offer or Rejected.
🛡️ Duplicate prevention	Detect normalized company/role/date duplicates per user, including concurrent requests.
⏰ Assessment reminders	View overdue, due-today and upcoming deadlines; edit or clear a deadline.
📊 Dashboard analytics	Track status counts, assessment reminders, offer rate and application activity over time.
📥 CSV export	Download all your records in an Excel-compatible CSV with formula-injection protection.
🔐 Authentication	Register, sign in, restore sessions and log out using JWT cookies and bcrypt password hashing.
👤 Private workspace	Every application belongs to its authenticated owner; other users cannot access it.
🔄 Error recovery	Retry failed refreshes without repeating successful mutations; cached metrics are marked stale.
📱 Responsive interface	Use the dashboard and forms on desktop or mobile, with table-local horizontal scrolling.


📈 From application to offer
```mermaid
flowchart LR
    A[Applied] --> B[Assessment]
    B --> C[Interview]
    C --> D[Offer]
    A --> E[Rejected]
    B --> E
    C --> E
```
The diagram illustrates a typical recruitment journey; the application permits users to update statuses directly.
📸 A closer look
<table>
  <tr>
    <td width="50%"><b>🔐 Sign in</b><br><img src="docs/screenshots/02-login.png" alt="Sign in screen" /></td>
    <td width="50%"><b>📋 Manage applications</b><br><img src="docs/screenshots/04-applications.png" alt="Application management" /></td>
  </tr>
  <tr>
    <td><b>⏰ Deadline reminders</b><br><img src="docs/screenshots/05-reminders.png" alt="Assessment reminders" /></td>
    <td><b>🛡️ Duplicate validation</b><br><img src="docs/screenshots/08-duplicate-validation.png" alt="Duplicate prevention" /></td>
  </tr>
  <tr>
    <td><b>📥 Excel-compatible export</b><br><img src="docs/screenshots/11-csv-export.png" alt="CSV export in Excel" /></td>
    <td><b>📱 Mobile layout</b><br><img src="docs/screenshots/17-mobile-view.png" alt="Mobile view at 390 pixels" width="280" /></td>
  </tr>
</table>See the [complete screenshot gallery](docs/screenshots/README.md) for registration, edit mode, filters, deletion confirmation, validation, error recovery and test evidence. All images show actual local execution with fictional records.
🧠 How it works
```mermaid
flowchart TD
    U[User] --> R[React 19 + Vite UI]
    R --> F[Cookie-aware Fetch API]
    F --> P[Vite /api proxy]
    P --> E[Express 5 API]
    E --> M[Auth / CSRF / Rate limiting]
    M --> AR[Authentication routes]
    M --> AP[Application routes]
    AR --> V[Validation and normalization]
    AP --> V
    V --> O[Mongoose 9 models]
    O --> DB[(MongoDB)]
    DB --- UC[Users collection]
    DB --- AC[Applications collection]
```
The frontend uses plain JavaScript, native fetch, and custom SVG/CSS charts rather than a charting dependency. The backend separates application construction (server/app.js) from database initialization and startup (server/index.js), allowing integration tests to use isolated databases and ephemeral ports.
Layer	Technology	Responsibility
Frontend	React 19, Vite 7, CSS, SVG	UI, state, charts and CSV generation
API	Node.js, Express 5	Routing, validation and error handling
Database	MongoDB, Mongoose 9	Persistence, models and unique indexes
Auth	bcryptjs, jsonwebtoken	Password hashing and session tokens
Testing	Node test suites, happy-dom	Validation, API integration and React workflows


📂 Project structure
InternTrack/
├── client/
│   ├── public/                  # Favicon assets
│   ├── src/                     # React UI, API client, charts, CSV, reminders
│   └── tests/                   # Client unit and workflow tests
├── server/
│   ├── middleware/              # Authentication, CSRF, rate limiting
│   ├── models/                  # User and Application schemas
│   ├── routes/                  # Authentication and application endpoints
│   ├── scripts/                 # Explicit legacy ownership migration
│   ├── tests/                   # Validation and MongoDB integration tests
│   ├── app.js                   # Express application factory
│   ├── index.js                 # Database connection and server startup
│   ├── validation.js            # Input validation and normalization
│   └── .env.example             # Environment template
├── docs/                        # Testing, screenshots and Code0 reflection
├── PROJECT_STATUS.md
└── README.md
🚀 Running locally
Prerequisites
Requirement	Notes
Node.js	22.12+ (a supported LTS release recommended)
npm	Included with Node.js
MongoDB Community Server	Local running instance, default port 27017
Git	To clone the repository
VS Code	Recommended editor; not required to run the app


1. Clone the project
git clone https://github.com/rangansaha/InternTrack.git
cd InternTrack
2. Configure the backend
From the project root, in PowerShell:
cd server
Copy-Item .env.example .env
npm.cmd ci
Edit server/.env and set a unique random JWT secret. Generate one locally using:
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
Environment variable	Value / purpose
PORT	5000 by default
MONGODB_URI	mongodb://127.0.0.1:27017/interntrack for local use
JWT_SECRET	Required random secret, at least 32 characters; never commit it
JWT_EXPIRES_IN	7d by default
COOKIE_SECURE	false for local HTTP; true over production HTTPS


Ensure MongoDB is running before starting the server. If installed as a Windows service, Get-Service MongoDB in PowerShell can check its status.
npm.cmd run dev
Backend: http://127.0.0.1:5000
3. Start the frontend
Open a second terminal from the project root:
cd client
npm.cmd ci
npm.cmd run dev
Frontend: http://127.0.0.1:5173

Create a fictional account to explore the application. Both development servers bind to the loopback interface. In Git Bash, use cp .env.example .env instead of PowerShell's Copy-Item.
🔌 API reference
Base URL: http://127.0.0.1:5000
Authentication
Method	Endpoint	Response
POST	/api/auth/register	201 user + CSRF token and cookies; 400, 409, 429 on errors
POST	/api/auth/login	200 user + CSRF token and cookies; 400, 401, 429 on errors
POST	/api/auth/logout	200 clears cookies; 403 for missing/invalid CSRF when authenticated
GET	/api/auth/me	200 current user + CSRF token; 401 for missing/invalid/expired session


Applications
All routes require authentication; mutations also require X-CSRF-Token.
Method	Endpoint	Response
GET	/api/applications	200 all current-user records; 401 unauthenticated
GET	/api/applications?status=Interview	200 filtered records; 400 invalid filter
POST	/api/applications	201 created record; 400, 403, 409, 413 (over 16 KB), 415 (non-JSON)
PATCH	/api/applications/:id	200 updated record; 400, 403, 404, 409
DELETE	/api/applications/:id	200 deletion confirmation; 400, 403, 404


Business rules
- Duplicate identity is the authenticated user + normalized company + normalized role + application date. Normalization trims, collapses whitespace and lowercases names. Changing status does not create a separate identity.
- Repeat applications on different dates are allowed. Different users may independently track the same opportunity.
- Deadlines are optional calendar dates (YYYY-MM-DD). Active applications show Overdue, Due today or Upcoming; offers and rejections are closed.
- Offer rate = offers / total applications × 100 (0% for an empty dataset). Dashboard and CSV include all of the user's records even when the table is filtered.
- CSV columns: Company, Role, Status, Application Date, Assessment Deadline. Uses UTF-8 BOM, RFC 4180-style escaping, formula neutralization, and a local-date filename; internal IDs and normalized fields are excluded.
🔐 Security by design
Protection	Implementation
Password hashing	bcryptjs; minimum 8 characters, maximum 72 UTF-8 bytes to avoid silent bcrypt truncation
Sessions	Expiring JWT in an HttpOnly cookie, SameSite=Lax, Secure for HTTPS deployment
CSRF	Double-submit token: X-CSRF-Token matches interntrack_csrf cookie
User isolation	Owner-scoped MongoDB queries; cross-user edit/delete returns 404
Rate limiting	Per-IP fixed window on authentication endpoints; 429 with Retry-After
Race protection	Per-user partial unique MongoDB index, plus 409 handling on duplicate writes
Input validation	Allowlisted fields, strict status enum, calendar dates and request size limits
Session cleanup	Cached data cleared and pending fetches aborted on logout or user change


The last dependency audit reported zero vulnerabilities after upgrading to Mongoose 9.13.6 / MongoDB driver 7.9.1. This is a point-in-time audit result, not a guarantee of security.
Existing records from older milestones
Unowned pre-authentication records are preserved, hidden from normal user queries, and never automatically assigned. The old global duplicate index is replaced by a partial per-user unique index.

If migrating an older local database, register the intended owner and run from server/:
# Dry run first
node scripts/migrate-legacy-owner.js --email student@example.com
# Apply only after reviewing the dry run
node scripts/migrate-legacy-owner.js --email student@example.com --apply
Conflicting records are skipped rather than deleted.
🧪 Testing & quality
Suite	Latest documented result
Server validation	15 passed
Real MongoDB API integration	13 passed
Client unit and React workflow	18 passed
Total	46 passed · 0 failed
Vite production build	Passed
npm audit (server and client)	0 reported vulnerabilities in each


Integration tests require a running MongoDB instance and use isolated test databases. Run from server/:
npm.cmd test
npm.cmd run test:api
npm.cmd audit
From client/:
npm.cmd test
npm.cmd run build
npm.cmd audit
Coverage includes input validation, authentication, CSRF, cross-user isolation, duplicate concurrency, persistence, dashboard calculations, CSV escaping, and refresh recovery. The manual Chrome walkthrough also identified a mobile overflow issue and missing favicon, which were fixed and retested at 390 × 844.

📄 [Test results](docs/TESTING.md) · [Manual checklist](docs/MANUAL_TEST_CHECKLIST.md) · [Screenshot evidence](docs/screenshots/README.md)
🤖 AI development with Code0
Built as part of the Frigga Cloud assessment using the Code0 VS Code extension (frigga.code0 2.3.2, VS Code 1.151.0). AI suggestions were treated as hypotheses to verify, not automatically accepted changes.
Activity	Focus	Outcome
C01	Input validation	Expanded edge-case tests; corrected flawed inherited-property assertions.
C02	API and database failures	Identified a missing database error mapping; added 503 and oversized payload tests.
C03	Frontend reliability	Fixed stale-data messaging and request races; handled legitimate empty-body responses.
C04	Authentication and security	Verified CSRF headers, cookie attributes and duplicate identity; rejected incorrect suggestions and added regression assertions.


Read the [complete Code0 activity log and reflection](docs/CODE0_LOG.md) for original findings, accepted/rejected recommendations, independent verification and outcomes. Agent-executed tests and personal manual verification are distinguished in the documentation.
🗺️ Development roadmap
Milestone	Deliverable	Status
M1	MERN foundation, create/list, persistence	✅
M2	Editing, deletion and status filters	✅
M3	Duplicate detection and assessment reminders	✅
M4	Dashboard analytics and CSV export	✅
M5	Authentication and user data isolation	✅
M6	Security audit, regression tests and documentation	✅


📝 Known limitations
- Designed for local demonstration; production requires HTTPS, secure cookie configuration and a deployment-specific security review.
- Rate limits are in-memory per process and reset on restart.
- No email verification, password reset, pagination or server-side JWT revocation list; logout clears client cookies, but a copied valid token can remain usable until expiry.
- Assessment reminders are in-app only, with no background, email or push notifications.
- Status constants are maintained in both backend and frontend modules.
- An initial transient HTTP 500 was observed during manual testing and recovered after re-login; its root cause was not established. The separately captured server-stop/recovery test demonstrates intentional outage handling, not a reproduction of the original 500.
📚 Documentation
Document	Purpose
[Code0 log](docs/CODE0_LOG.md)	Four development activities and reflection
[Testing report](docs/TESTING.md)	Automated and manual verification
[Manual checklist](docs/MANUAL_TEST_CHECKLIST.md)	Browser workflows and expected outcomes
[Architecture walkthrough](docs/WALKTHROUGH.md)	Implementation notes
[Screenshot gallery](docs/screenshots/README.md)	Actual UI and testing evidence
[Interview guide](docs/INTERVIEW_GUIDE.md)	Technical Q&A and demonstration script
[Project status](PROJECT_STATUS.md)	Development checkpoints


<div align="center">Built by Rangan Saha
B.Tech · Computer Science & Engineering (Data Science)
 
One place for every internship application.
</div>
