# Job Tracker

A personal log of job applications. Open the list, see who needs a follow-up and record the next step.

**MVP · v0.2** — Source implementation. [Interactive demo](https://merl1nnnn.github.io/job-tracker-demo/)

## Run

Use Node 24+. Run `npm install` then `npm run dev` for the demo. Run `npm test` for domain and browser storage tests, and `npm run check` for type checking. Build static Pages assets with `npm run demo` and serve the entire dist directory over HTTP.

For the database edition run `docker compose up --build` and open http://localhost:3000. Swagger UI is at `/docs/`. The database credentials in compose.yaml are for local development only.

- [Product specification and acceptance tests](docs/spec.md)
- [Interface guidelines](docs/design.md) · [Open the layout study locally](docs/preview.html)
- [Architecture and delivery plan](docs/architecture.md)
- [OpenAPI 3.0 contract](docs/openapi.json)

## Editions

| | GitHub Pages demo | Local full stack |
|---|---|---|
| Client | React + TypeScript | Same client |
| Persistence | Browser localStorage | Express on Node.js + PostgreSQL |
| Initial state | 18 fictional applications | Empty database |
| API docs | Static Swagger UI, requests disabled | Interactive Swagger UI |
| Reset | Restore sample data | Unavailable |

The demo is for sample data. Anyone using the same browser profile can see local entries. The local edition is intended for one person on a trusted machine.
