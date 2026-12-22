# Production browser journeys

The browser tests run the Next production build and Express against a disposable PostgreSQL database. The weather world supplies data to the backend through real loopback HTTP.

```mermaid
flowchart LR
    Browser["Playwright Chromium"] --> Next["Next production · 3100"]
    Browser --> API["Express test process · 4100"]
    API --> DB["PostgreSQL test DB · 5433"]
    API --> World["Weather/geocoding · 4110"]
    API --> Control["LLM scenario control · 4111"]
```

## Running locally

From the repository root in PowerShell:

```powershell
npm ci --prefix backend
npm ci --prefix frontend
node frontend/node_modules/@playwright/test/cli.js install --with-deps chromium
npm run db:test:up
npm run test:e2e:smoke
npm run test:e2e
npm run test:e2e:full -- --workers=1
npm run test:e2e:smoke -- --repeat-each=5
npm run e2e:traceability
npm run e2e:report
```

Set `E2E_FRONTEND_PORT` before running if port 3100 belongs to another process. The test API and world use ports 4100, 4110 and 4111. Playwright launches and stops these processes. If you want the app to stay running, run `npm run e2e:stack` in one shell and set `E2E_MANUAL_STACK=1` before starting Playwright in another shell. Run `npm run e2e:stack:down` to stop that managed stack. Use the same frontend port in both shells.

The default Compose database uses port 5433. Set `DATABASE_URL_TEST` if you maintain another disposable loopback PostgreSQL database. Its name must contain `test`. Startup applies migrations and truncates saved weather records after checking the database identity. Shared uses of the same database should run sequentially. The launcher clears the model key and redirects weather, archive, and both geocoders to the fixture server. CI builds run the About content checker and require the real submission metadata.

Run the opt-in dashboard budget in its own process:

```powershell
$env:E2E_INCLUDE_PERF = '1'
npm run test:e2e:full -- --project=chromium-desktop --grep '@perf'
Remove-Item Env:E2E_INCLUDE_PERF
```

## Test seams

The production rehearsal build sets NEXT_PUBLIC_WARMUP_MAX_MS=8000 and uses an explicit loopback build context. J21 holds the first health response, checks the delayed banner, then verifies that weather and summary requests proceed in order. Browser tests capture report-only CSP diagnostics alongside console errors. [Production smoke](../deployment/live-smoke.md)

| Seam                                          | Behavior and verification                                                                                                                                                                                                                                                                    |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/src/lib/clock.ts`                    | Services use a single clock seam for forecast dates and metadata. `CLOCK_FIXED_ISO` applies only in `test`. `clock.test.ts` proves validation and real clock behavior in development and production. Cache expiry still measures elapsed time.                                               |
| `backend/src/modules/ai/llm/scripted-mock.ts` | The configured mock provider loads `LLM_MOCK_SCRIPT` and reads `E2E_CONTROL_URL` only under `NODE_ENV=test`. `scripted-mock.test.ts` verifies the ignore behavior, invalid-script errors and tool-result templates. Browser cases scope optional model modes to the selected synthetic turn. |
| Existing provider URL configuration           | Forecast, archive, Open-Meteo geocoding and Nominatim already accept environment URLs. The test launcher supplies loopback origins for those providers.                                                                                                                                      |
| App shell hydration marker                    | `data-hydrated` reflects the existing persisted location store’s readiness. Browser helpers wait for it before interaction.                                                                                                                                                                  |

The shipped map uses Google Maps JavaScript. The sandbox can serve neutral PNG tiles for fixture tests. Google’s loader and map rendering are outside the isolated run, so the map journey covers its missing-key UI and accessible alternatives.

## Fixtures and debugging

- Use the shared `app` fixture to start with the pinned browser clock, a fresh storage context, and strict console, dialog and request checks. Its one console allowlist rule covers the browser’s unused Next CSS preload advisory. Hydration warnings fail.
- Seed saved records with a test-specific note tag and track their IDs for cleanup. Keep related mutating spec cases serial. Read-only scenarios use independent contexts.
- Prefer named roles and labels. One data attribute pair identifies shell hydration. Add a PRD story or feature tag to each test title.
- Smoke covers the primary feature flows. Journey, state, security, accessibility and responsive tags add scenario checks. Desktop and mobile use Chromium. The tablet project selects responsive cases. Set `E2E_CROSS_BROWSER=1` and install Firefox and WebKit to run their smoke projects.
- Reports, traces, screenshots on failure, and JUnit output are under `reports/e2e/`. Open the HTML report with `npm run e2e:report` or a specific trace with `npm run e2e:trace -- <trace.zip>`. A failed attempt followed by a passing retry is counted as flaky in the job summary.
- Quarantine entries need an issue number and `expires YYYY-MM-DD` in the declaration. The traceability guard excludes them from P0 coverage and rejects more than three or an expired annotation.

Playwright manages the production processes using its web-server configuration. [Playwright web-server guide](https://playwright.dev/docs/test-webserver)
