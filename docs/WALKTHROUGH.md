# Milestone 1 walkthrough

1. Install prerequisites and open the root folder in VS Code. Follow README setup.
2. Read `server/validation.js` first. Run the unit tests before installing other packages if Node is ready. Explain why checking `typeof` before `.trim()` matters, and why a regex alone cannot validate February 30.
3. Read `models/Application.js` and `routes/applications.js`. Mongoose maps a JS object to a MongoDB document. A successful POST awaits the database write before returning 201. A GET queries MongoDB every time.
4. Read `server/app.js` and `index.js`. Middleware parses JSON, routes dispatch, error middleware handles exceptions; `index.js` starts only after a successful database connection.
5. Start both servers. Create a fictional record. Open browser DevTools (F12) -> Network -> look for POST 201 and GET 200. Use the Response tab and match the returned ID. Do not show secrets.
6. Read React `App.jsx`: controlled fields use state; submit calls the API wrapper; successful response clears fields and reloads list; `useEffect` loads the list on initial mount. Vite forwards relative `/api` requests to Express, so no permissive CORS configuration is required locally.
7. Run unit and real API tests; run manual persistence test with actual backend restart. Capture evidence. Perform the Code0 tasks and record your own decisions.
8. Run the frontend build, check the README and commit verified work locally.

## Troubleshooting

| Symptom | Check |
|---|---|
| `npm.ps1 cannot be loaded` | Use `npm.cmd`, not a global execution-policy change. |
| `node` or `code` not recognized | Reopen terminal after install; check PATH or open VS Code from Start menu. |
| MongoDB connection refused | Check MongoDB Community Server is installed, service is running, port 27017 reachable and URI correct. Compass is only a client. |
| `Missing MONGODB_URI` / startup failed | Ensure `server/.env` exists, not `.env.txt`, and run from `server`. |
| EADDRINUSE 5000 | Identify the old process (`Get-NetTCPConnection -LocalPort 5000`), stop your old server or update both proxy and PORT. |
| Frontend 500 or fetch failed | Verify backend console and direct GET via PowerShell; confirm ports and Vite proxy. |
| Test database permission error | Prefer local MongoDB; use `TEST_MONGODB_URI` with a dedicated development instance and permissions for its temporary DB. |
| npm dependency install failure | Check network and npm registry; don't claim a passing build. |

## Interview checkpoints

- Why separate `app.js` from `index.js`? The test can start the same Express app on a random port without invoking production startup.
- Why Mongoose? Schema constraints, convenient document queries, timestamps.
- Why explicit server validation too? A caller can bypass the browser form; type-checking prevents unintended casting, and allowlisting avoids mass assignment.
- Why use 201 instead of 200 for POST? It communicates resource creation.
- Why reload after saving? The list reflects the database, including generated IDs and timestamps.
- What proves persistence? Same ID returned after actual write and reconnect/restart, not just an item remaining in React state.
- Why no auth yet? This is a loopback-only prototype using fictional data; authentication and per-user authorization are later work.

## Next milestones (not implemented)

1. Add PATCH/DELETE routes with ObjectId validation (400 invalid ID, 404 absent record), edit form and delete confirmation. Test valid and invalid changes, deletion, persistence. Add GET status filtering with allowlisted enum.
2. Add a normalized duplicate key (company + role + application date) with a unique MongoDB index; handle duplicate-key 409, migration for existing duplicates. Define whether repeat applications on different dates are allowed.
3. Add optional assessment due date, validated; show upcoming/overdue reminders in the UI. No background notifications unless explicitly implemented and tested. Dashboard status counts can be derived from fetched list for the initial small dataset. Add chart labels and accessible counts.
4. Add CSV download from visible or all records (state the choice), proper quoting and protection against spreadsheet formula injection. Test commas, quotes and newline fields.
5. If time permits, add authentication with hashed passwords, secure session or token design, per-user data scoping and authorization for all routes. Test isolation with two fictional users before considering deployment. Otherwise document local-only limitation.
6. Freeze feature work, rerun all tests and update README/screenshots and Code0 evidence; publish source and submit yourself.
