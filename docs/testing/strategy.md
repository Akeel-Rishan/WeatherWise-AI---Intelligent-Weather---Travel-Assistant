# Backend testing strategy

The production-browser tier tests user journeys across desktop and mobile using the local weather world and real HTTP. The formal AI tier scores chat replies against independent reference measurements. [Browser setup](e2e.md) · [AI methodology](../evals/methodology.md)

Every production bug fix gets a regression test that names the behavior and fails before the fix.

| Project or technique | Boundary                                                                                                                                              | Location                                                                                          |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Unit                 | Pure helpers and in-process tests with fake collaborators. No database, external network or wall-clock dependencies for new tests.                    | `backend/src/**/*.test.ts`, `backend/test/unit/`                                                  |
| Integration          | Supertest, real Express and Prisma, disposable PostgreSQL 16, and a loopback HTTP provider. The older history suite still stubs historical retrieval. | `backend/test/integration/`, `backend/test/security/`, `backend/test/history.integration.test.ts` |
| Contract             | Express route inventory, generated OpenAPI structure, schema snapshots and actual HTTP responses validated with AJV 2020 and formats.                 | `backend/test/contract/`                                                                          |
| Golden               | Reviewed deterministic trip and packing results, prompt versions and digests, and the OpenAPI document.                                               | `backend/test/golden/`, `backend/test/contract/`                                                  |
| Property             | fast-check calendar, cutoff and score invariants. Failed properties report the seed and shrunk path.                                                  | `backend/test/unit/invariants.test.ts`                                                            |
| Resilience           | Loopback sequences, HTTP timeouts and stale recovery. Unit tests fake timers for exact timing assertions.                                             | `backend/test/integration/api.int.test.ts`, `backend/src/lib/`                                    |
| Performance          | Opt-in warm trip timings and a local load smoke with 50 clients.                                                                                      | `backend/test/perf/`, `backend/scripts/load-smoke.ts`                                             |

The test runner checks `DATABASE_URL_TEST` before migrating, rejects the application database, and confirms the connected database name before clearing saved records. Use the isolated Compose database and run DB-backed commands sequentially. All suites remove the Gemini key and disable external fetches through Undici. Local fake providers, Supertest and Postgres run on loopback. The network guard covers fetch through Undici. It does not intercept unrelated Node networking APIs.

Pin the clock with `test/helpers/clock.ts` and use `vi.useFakeTimers()` for tests of elapsed time. The timing guard records the existing direct clock and randomness calls with file-level explanations. Use explicit fixture dates and preserve real timer cleanup in HTTP tests.

Property tests default to 200 cases. Shuffle runs use 50. To reproduce a Vitest order failure, set `TEST_SEED` to the reported seed and run `npm run test:shuffle --prefix backend`. For fast-check, temporarily pass its reported `seed` and `path` to the relevant `fc.assert` options and run the named test with `npm run test:unit --prefix backend -- -t "test name"`.

CI calculates coverage from all application source files, including unexecuted files. Reviewed exclusions and reasons live in `backend/test/coverage-exclusions.json`. The baseline uses the pre-existing unit suites. The final run combines the unit, integration and contract projects. See the [baseline](baseline-coverage.md), [final coverage](final-coverage.md) and [known gaps](known-gaps.md).
