# WeatherWise AI

Know the Weather. Plan Smarter. Travel Better.

## Prerequisites

Node.js 22.x, npm, Git, and Docker with Compose.

## Run locally

```powershell
npm run install:all
Copy-Item backend/.env.example backend/.env
npm run db:up
npm run db:migrate
npm run dev
```

On macOS or Linux, use `cp backend/.env.example backend/.env` for the copy step.
Use `npm run dev --prefix backend` to start just the API.

Open [the frontend](http://localhost:3000) for connection status,
[API liveness](http://localhost:4000/api/health),
[database readiness](http://localhost:4000/api/health/ready), or
[Swagger UI](http://localhost:4000/api/docs).

If port 5432 is occupied, set `POSTGRES_PORT` in the shell that runs Compose and update the
port in `backend/.env`. For an existing hosted PostgreSQL database, use the provider URLs in
`backend/.env` and run `npm run db:deploy --prefix backend` to apply committed migrations.
Run `npm run db:down` to stop the local container while retaining its volume.

Run `npm run lint`, `npm test`, `npm run build`, or `npm run format` from the root to run
the corresponding task in both projects.

## Testing

From the repository root, use the Node version in `.nvmrc`.

```powershell
npm ci --prefix backend
npm ci --prefix frontend
npm run verify

npm run db:test:up
$env:DATABASE_URL_TEST = 'postgresql://weatherwise_test:weatherwise_test_local@127.0.0.1:5433/weatherwise_test'
npm run test:integration --prefix backend
npm run test:contract --prefix backend
npm run test:coverage --prefix backend
npm run db:test:down
```

In Bash, use `export DATABASE_URL_TEST='postgresql://weatherwise_test:weatherwise_test_local@127.0.0.1:5433/weatherwise_test'`. Integration tests apply migrations and clear saved records in this disposable database. Reserve port 5433 for Compose or provide a separate PostgreSQL test database whose name contains `test`. Run the database-backed commands one at a time. The test suite uses local weather fixtures and runs without a Gemini key.

Set `UPDATE_GOLDEN=1` and rerun `npm run test:unit --prefix backend -- deterministic-goldens` after reviewing an intentional output change. Prompt edits require a version bump. Set `UPDATE_OPENAPI_SNAPSHOT=1` and run `npm run test:contract --prefix backend` for OpenAPI changes. Inspect the resulting diff and record breaking changes in [the API changelog](docs/api-changelog.md). Update the committed provider captures with trimmed responses and record their dates in [the fixture guide](backend/test/fixtures/README.md).

For the timezone, shuffle, mutation and performance commands, see [the test strategy](docs/testing/strategy.md) and [CI guide](docs/ci.md).

With the disposable DB running, install Chromium once and run the production-browser and AI checks.

```powershell
node frontend/node_modules/@playwright/test/cli.js install --with-deps chromium
npm run verify:e2e
npm run test:e2e
npm run e2e:report
```

The browser stack uses local providers. The deterministic AI gate uses scripted replies and independently checked forecast values. [Browser test setup](docs/testing/e2e.md) · [AI evaluation methodology](docs/evals/methodology.md)

## Deployment

Vercel serves the frontend, Render serves the API, and Neon stores shared history. Public URLs are configured during setup. The ordered runbook covers the first migration, exact CORS origin, commit verification and rollback. [Deployment runbook](docs/deployment/runbook.md) · [Environment matrix](docs/deployment/environment.md) · [Live smoke](docs/deployment/live-smoke.md)

## Folders

- `frontend/` holds the Next.js App Router status page and client setup.
- `backend/` holds the Express API, Prisma schema and migrations, and integration tests.
- [Backend conventions](docs/backend-conventions.md) describes how to add API modules.
