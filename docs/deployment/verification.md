# Local deployment rehearsal

The rehearsal used Windows, Node 22, disposable local PostgreSQL and deterministic weather fixtures. The production-mode API ran from built JavaScript with runtime dependencies only and a 384 MB V8 old-space cap. The browser checks used `next start` against the local test stack. Cloud services and live Gemini billing were outside this rehearsal.

| Check                                        | Local result                                                                                                                                                                                                                                                                                                  |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Startup guard                                | Process exited with code 1 for a wildcard origin, a non-PostgreSQL URL, absent proxy trust, a mock provider and a test-clock override. Each error identified its setting without printing its value.                                                                                                          |
| Production liveness and readiness            | Liveness reported package `0.1.0`, the rehearsal SHA, an ISO startup time and `production`. PostgreSQL readiness reported `database: up` and 77 ms in the cold process.                                                                                                                                       |
| CORS and forwarded client IP                 | The production process returned the exact allowed origin and omitted the allow-origin header for a disallowed origin. The proxy integration test separates two forwarded clients and keeps the same bucket when a client changes its leftmost untrusted entry.                                                |
| Shutdown                                     | Tests invoked the registered signal and fatal-error listeners on a real HTTP server. The in-flight response finished before database disconnect. A separate readiness test expects 503 while draining. Render delivery of SIGTERM remains a hosted check.                                                     |
| Migration and release poll                   | Prisma applied or checked the schema on a disposable PostgreSQL database and printed its current status. The exact-SHA poll matched both fixture origins in 54 ms.                                                                                                                                            |
| Playwright production-build smoke            | 22 passed in 33.1 s, including the desktop and mobile cold-start tests. The blocked probe exercised a delay of approximately four seconds. No CSP violation events were captured. The 12-second and exhausted-wait cases are covered with fake timers.                                                        |
| Live browser commands against local fixtures | Read-only browser run passed. Initial and warm hero-visible times were 1,464 ms and 704 ms. The optional run passed all three tests including one scripted grounded chat and one tagged create/delete flow.                                                                                                   |
| Secret scan                                  | Temporarily adding both credential patterns caused the scanner to fail with only the file and credential classes. Restoring the file returned the scan to green. Only `.example` environment files are tracked.                                                                                               |
| Dependency audit                             | Frontend passed `npm audit --omit=dev --audit-level=high`. The same command in backend reported a high mysql2 advisory through the optional Prisma CLI dependency chain. The Render runtime tree excludes the CLI and optional packages and passed `npm audit --omit=dev --omit=optional --audit-level=high`. |

`npm run verify` passed with four Vitest workers, including 755 backend unit tests, 401 frontend Vitest tests, two build-configuration tests and both builds. The combined backend unit, Postgres integration and OpenAPI contract run passed 786 tests. V8 coverage was 91.82% statements, 82.98% branches, 93.44% functions and 93.38% lines. A subsequent integration run passed 15 tests, including two CLI rehearsals for migrations and tag- and age-scoped maintenance. `actionlint` 1.7.12 passed on all workflows.

## HTTP headers

- Next preview returned `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, the configured `Permissions-Policy`, `Content-Security-Policy-Report-Only`, and `X-Robots-Tag: noindex, nofollow`. Its robots file disallowed crawling. Vercel adds the frontend HSTS header at the edge.
- The compiled API returned `X-Request-Id`, Helmet CSP, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Origin-Agent-Cluster: ?1`, `Referrer-Policy: no-referrer`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `X-DNS-Prefetch-Control: off`, `X-Download-Options: noopen`, `X-Frame-Options: SAMEORIGIN`, `X-Permitted-Cross-Domain-Policies: none`, `X-XSS-Protection: 0`, `Vary: Origin`, exact origin and exposed headers for an allowed origin, and `Cache-Control: no-store`.
- Neither app emitted `X-Powered-By`. The API preflight test checks the 600-second cache and the absence of allow-credentials.

## Load and memory

| Rehearsal                                            | Clients | Requests | Errors | Result                                                                                      |
| ---------------------------------------------------- | ------: | -------: | -----: | ------------------------------------------------------------------------------------------- |
| Existing `npm run load:smoke --prefix backend`       |      50 |   12,452 |      0 | p95 86.65 ms, two upstream fixture requests during 15 s                                     |
| Compiled production API, 200 distinct forecast cells |      50 |      600 |      0 | Peak and end RSS 154.59 MiB, peak and end used heap 60.77 MiB, 1.72 s including observation |

The second pass exercised the full forecast cache size. It gives a local RSS measurement for that workload. Simultaneously filled geocoding, history, summary, trip and session caches and sustained cloud traffic remain unmeasured.

## Read-only API smoke

| Check                                    | Result                                | Duration (ms) |
| ---------------------------------------- | ------------------------------------- | ------------: |
| Wake-up and liveness                     | One request                           |            52 |
| PostgreSQL readiness                     | DB probe 11 ms                        |            18 |
| SSE and export CORS                      | Passed                                |             8 |
| OpenAPI and Swagger UI                   | Passed                                |           144 |
| Colombo search and forecast              | One result, local encoding `identity` |           121 |
| Ten historical days and activity catalog | Passed                                |            14 |
| AI status and request validation         | Passed without a model call           |            35 |

The opt-in API run also passed tagged save, edit, CSV and cleanup checks and exercised one scripted SSE message. Response compression remains a hosted edge check.

## Lighthouse

| Page      | Profile | Accessibility | Best Practices | Performance |    CLS |    LCP |
| --------- | ------- | ------------: | -------------: | ----------: | -----: | -----: |
| Dashboard | Desktop |           100 |            100 |         100 | 0.0014 | 181 ms |
| About     | Desktop |           100 |            100 |         100 |      0 | 246 ms |
| Dashboard | Mobile  |           100 |            100 |          79 |      0 | 793 ms |
| About     | Mobile  |           100 |            100 |          99 |      0 | 664 ms |

These are single local runs with fixture data. Run the [first deployment checklist](runbook.md) for hosted health, commit agreement, CORS, SSE, warm and cold hero time, runtime memory, Neon wake latency, weather success rate and rollback.
