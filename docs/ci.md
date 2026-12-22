# Continuous integration

## Browser and AI evaluation jobs

| Job                        | Event                                    | Expected duration                                           |
| -------------------------- | ---------------------------------------- | ----------------------------------------------------------- |
| `e2e-smoke`                | Pull request                             | 3–8 min including browser installation and production build |
| `ai-eval-deterministic`    | Pull request                             | 1–3 min including migrations and install                    |
| `e2e-full` and `e2e-merge` | `main`, nightly, manual                  | 4–10 min per shard plus report merge                        |
| `e2e-cross-browser`        | Nightly                                  | 5–12 min, informational                                     |
| `ai-eval-live`             | Nightly or manual on the main repository | Up to 25 min with two sequential repeats                    |

Require `e2e-smoke` and `ai-eval-deterministic` alongside the earlier checks. Reproduce them with `npm run db:test:up` and `npm run verify:e2e`. Use `npm run test:e2e:full -- --shard=1/2` to reproduce a full-suite shard. Playwright artifacts include HTML reports and retry traces. Evaluation artifacts include per-turn claims, category results and threshold decisions.

For live runs, open repository **Settings → Environments**, create `ai-eval`, add `GEMINI_API_KEY` as an environment secret, and add `LLM_MODEL` as an environment variable. The live job skips when credentials are absent. Failed thresholds add a tracking issue or comment with the failing metrics and a run link. [E2E setup](testing/e2e.md) · [AI methodology](evals/methodology.md)

## Backend and frontend CI

Production deployment is opt-in through `PRODUCTION_DEPLOY_ENABLED=true`. After CI succeeds on main, the deploy workflow verifies the tip, applies migrations using the GitHub production environment's DIRECT_URL, then submits the exact SHA to Render's deploy hook. Vercel builds through Git integration. After both hosts report the expected SHA, the workflow runs API and browser smoke and publishes artifacts. A scheduled read-only check runs every six hours. [Deployment environment and setup](deployment/runbook.md)

Standard verification uses Node 22 from `.nvmrc`, lockfile installs and a disposable PostgreSQL 16 service. The optional live evaluation uses its environment credentials. Frontend production builds require an HTTPS NEXT_PUBLIC_API_URL, and CI supplies an inert example origin.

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

Push the feature branch and open a pull request to see CI jobs under **Checks**. Include the backend-unit matrix legs, `e2e-smoke` and `ai-eval-deterministic` in branch protection. The frontend build runs the About content check with `CI=true`. Fill the About submission metadata before building. Under **Actions → Backend stability**, use **Run workflow** and select the mutation option to run Stryker.
