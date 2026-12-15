# Architecture and delivery

## One client, two adapters

React components call a typed ApplicationRepository. Select the implementation once at build time. Both implementations return promises and the same domain errors.

| Method | HTTP adapter under /api | Demo adapter |
|---|---|---|
| list() | GET /applications | Read a versioned JSON array |
| create(input) | POST /applications | Assign UUID and append |
| replace(id, input) | PUT /applications/{id} | Replace by ID |
| remove(id) | DELETE /applications/{id} | Remove by ID |

Use full replacement for edits, including clearing a reminder. No separate reminder table. Keep filter, sort, counts and date logic in shared TypeScript functions. Loading the entire list is a deliberate tradeoff for a small personal dataset. The API validates every write independently. Send the browser IANA zone in X-Time-Zone on writes to calculate local today.

## Storage

PostgreSQL table applications maps camelCase to snake_case. Use uuid primary key, text for strings and DATE for both dates. Add NOT NULL on required fields, status and length checks, follow_up_on >= applied_on and a constraint requiring null follow_up_on for closed statuses. Generate UUIDs in Node. Use parameterized SQL, versioned migrations and ISO date strings on reads. Last successful write wins.

Demo key job-tracker:v1. Seed only if missing. An empty array means the user removed everything. Generate 18 fictional rows covering every status, with two overdue and one due today relative to first use. Reset regenerates dates. On malformed storage show a recovery message and require confirmation before resetting. Commit UI changes after successful persistence.

## Deployment targets

- Pages build uses VITE_DEMO_MODE=true and the repository base path /job-tracker/ (adjust to actual slug). Use relative assets and a single screen. Bundle Swagger UI and openapi.json under docs/ with supportedSubmitMethods set to an empty array. No API requests or secrets.
- Local build uses VITE_DEMO_MODE=false. Express serves the built client, /api and /docs from one origin. Compose starts PostgreSQL with a named volume, waits for readiness, runs migrations and starts the app. Bind the app to 127.0.0.1 and keep the database internal. DATABASE_URL stays server-side. No public deployment of personal data without access control.
- Local startup command is docker compose up --build. Verify persistence after a restart.

## Build order

1. Define TypeScript types from the contract. Test date boundaries, validation and status transitions.
2. Build the list and form with the demo adapter. Run the acceptance cases at desktop and mobile widths.
3. Add migrations, Express routes and Swagger UI. Test 400, 404, 500 and successful writes against a disposable PostgreSQL database.
4. Run the same repository tests against both adapters. Verify Compose startup from a clean checkout and Pages under a subpath. Check that the demo never contacts the API.
