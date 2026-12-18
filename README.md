# WeatherWise AI

Know the Weather. Plan Smarter. Travel Better.

## Prerequisites

Node.js 20.19 or newer on a supported LTS release, npm, Git, and Docker with Compose.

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

## Folders

- `frontend/` holds the Next.js App Router status page and client setup.
- `backend/` holds the Express API, Prisma schema and migrations, and integration tests.
- [Backend conventions](docs/backend-conventions.md) describes how to add API modules.
