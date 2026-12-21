# Continuous integration

CI uses Node 20 from `.nvmrc`, lockfile installs and a disposable PostgreSQL 16 service. The workflows require no repository secrets.

| Job                     | Checks                                                                       | Expected duration including install |
| ----------------------- | ---------------------------------------------------------------------------- | ----------------------------------- |
| `backend-static`        | ESLint, Prisma generation, typecheck and build                               | 1–3 min                             |
| `backend-unit`          | UTC, Colombo, Los Angeles and Auckland runs. UTC uploads coverage and JUnit. | 1–3 min per parallel leg            |
| `backend-integration`   | Migrations, HTTP integration, contract validation and drift                  | 1–3 min                             |
| `backend-coverage-gate` | Combined coverage after unit and integration pass                            | 1–3 min                             |
| `frontend`              | ESLint, typecheck, existing Vitest tests and production build                | 2–5 min                             |
| `security-info`         | Dependency audit and PR dependency review                                    | 1–3 min                             |
| `shuffle-flake`         | Nightly or manual five-seed repeat                                           | 3–6 min                             |
| `mutation`              | Manual three-module Stryker run with a 20-minute job limit                   | 5–15 min                            |

Durations are estimates for hosted jobs. See the logged timings for local runs.

## Reproduce the jobs

The following commands use PowerShell from the repository root. In Bash set variables with `export NAME=value`.

```powershell
npm ci --prefix backend
npm ci --prefix frontend
$env:CI = 'true'
npm run verify
npm run test:tz --prefix backend

npm run db:test:up
$env:DATABASE_URL_TEST = 'postgresql://weatherwise_test:weatherwise_test_local@127.0.0.1:5433/weatherwise_test'
npm run test:integration --prefix backend
npm run test:contract --prefix backend
npm run test:drift --prefix backend
npm run test:coverage --prefix backend
npm run test:flaky --prefix backend
npm audit --prefix backend --audit-level=high
npm audit --prefix frontend --audit-level=high
```

Read the failing assertion in the job log first. The UTC job uploads its test and coverage summaries. The coverage gate uploads the HTML and JSON report. A contract failure can include the committed snapshot, the generated snapshot and a breaking-change list. Prisma drift output describes schema differences between the database after migration and `schema.prisma`. To check GitHub Actions syntax locally with [actionlint](https://github.com/rhysd/actionlint), run `actionlint` at the repository root.

Push the feature branch and open a pull request to see CI jobs under **Checks**. Prefer requiring the five main checks, including every backend-unit matrix leg, in branch protection. The frontend build runs the About content check with `CI=true`. Replace About placeholders with the real submission metadata before expecting it to pass. Under **Actions → Backend stability**, use **Run workflow** and select the mutation option to run Stryker.
