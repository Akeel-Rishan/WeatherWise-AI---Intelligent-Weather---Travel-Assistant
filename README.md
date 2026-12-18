# WeatherWise AI

Know the Weather. Plan Smarter. Travel Better.

## Prerequisites

Node.js 20.19 or newer, npm, and Git.

## Run locally

```sh
npm run install:all
npm run dev
```

Open [the frontend](http://localhost:3000) to see the API connection and uptime. The Express
health endpoint is [available on port 4000](http://localhost:4000/api/health).

The defaults work without local environment files. To override them, copy
`backend/.env.example` to `backend/.env` or `frontend/.env.example` to `frontend/.env.local`
and edit the applicable values.

Run `npm run lint`, `npm test`, `npm run build`, or `npm run format` from the root to run
the corresponding task in both projects.

## Folders

- `frontend/` holds the Next.js App Router status page and client setup.
- `backend/` holds the Express API, middleware, and endpoint tests.
- `docs/` is reserved for project documentation.
