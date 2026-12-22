# Browser and evaluation verification

## Stack and suites

All three readiness checks returned HTTP 200 on the managed local stack. Weather served `http://127.0.0.1:4110/health`, Express served `http://127.0.0.1:4100/api/health/ready`, and Next served `http://localhost:3101/`. The usual frontend port is 3100. The backend and Postgres used test-only data. The manual shutdown stopped the test processes.

| Check                                                              | Result                                                                                                                            |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| CI-mode Chromium smoke                                             | 20 passed in 53.8 s, zero retries                                                                                                 |
| Desktop and mobile journey run before adding the persona scenarios | 44 passed in 50.5 s. The full suite also exercised all eight added persona executions.                                            |
| Full Chromium run                                                  | 87 passed with one worker in 2.2 min, zero failures or flakes                                                                     |
| Five Chromium smoke repetitions                                    | 100 passed in 1.4 min, zero failures or flakes. Stale forecast recovery was the slowest case at about 7 seconds.                  |
| Firefox and WebKit smoke                                           | 20 passed in 1.1 min                                                                                                              |
| axe                                                                | 32 executions across eight routes, two themes and two Chromium viewports, zero serious or critical findings in the sampled states |
| Frontend lint, typecheck, unit tests, production build             | Passed, 393 unit tests                                                                                                            |
| Backend lint, typecheck, unit tests, build                         | Passed, 740 unit tests in each of the four timezone runs                                                                          |
| Combined backend suites with disposable Postgres                   | Passed, 771 tests                                                                                                                 |
| Backend coverage (statements / lines / functions / branches)       | 91.85% / 93.44% / 93.54% / 82.93%, global gates met                                                                               |
| Prisma schema drift                                                | No difference                                                                                                                     |
| Workflow YAML                                                      | Both workflows parsed. Hosted GitHub jobs remain to be verified.                                                                  |

The latest standalone dashboard budget measured **370 ms** to a visible hero, **1,180 ms** LCP and **0** CLS on local Chromium with a warm API and a fresh browser context. The browser made three API requests (overview, summary and health), with exactly one overview request. The JavaScript files requested by that point total **1,872,483 bytes** from the production build, or **588,129 bytes** gzipped locally. The gzip figure estimates compressed size from files. This is a single synthetic-world observation.

The traceability guard covers **15 of 15 P0 requirements**. US-02, US-03, US-04, US-06, US-07, US-08, US-10, US-11, US-12 and US-13 each have one declaration. There are zero quarantined tests. [Generated traceability](e2e-traceability.md)

## Regression drills

Each temporary change was reverted after the test failed. The corresponding tests passed again with the original source.

| Temporary change                                                              | Test that detected it                                         |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Rename the CSV export prefix                                                  | Saves an Explorer result and downloads its daily data         |
| Send Celsius when Fahrenheit was selected                                     | Presents Fahrenheit data and persists the choice              |
| Remove the search combobox name                                               | Searches London and restores the selected region after reload |
| Send alternate coordinates on clarification selection                         | Asks which Springfield the user means                         |
| Remove saved-list invalidation (the hook already used a fire-and-forget call) | Edits a saved record and deletes it from the filtered list    |
| Start the summary request before resolving the weather overview               | Opens the dashboard and loads Colombo weather                 |
| Hide the saved forecast badge                                                 | Shows saved weather after an expired forecast cannot refresh  |
| Add a benign console error and external fetch                                 | Opens the dashboard and loads Colombo weather                 |

The browser fixture intercepted the external fetch before it left the test. The stale test records elapsed upstream request times in its Playwright attachment. In the final desktop run it warmed the forecast at 0 ms, then sent the first failing refresh at 4,974 ms and subsequent retries between 5,188 and 6,454 ms. It waited for an API `STALE` header and verified the visible “Saved data” badge. There are no fixed sleeps in the specs. The dashboard test asserts the overview response precedes the summary response. The saved-record delete test asserts that the filtered list updates after confirmation.

The evaluator’s independent numeric check still rejected 26°C against a reference of 24°C when a temporary copy of production grounding accepted it at a 5° tolerance. The report recorded a false accept. The real verifier kept its original 0.6° tolerance. A neutral wording change with the same prompt version made the prompt digest guard fail. Restoring the wording passed the guard. A separate synthetic-marker case fails the private-output gate.

## Product changes exposed by tests

- The Springfield clarification flow now preserves the chosen region and display name when the answer requests the same coordinates. “Asks which Springfield the user means” checks both the submitted coordinates and Illinois on the weather card. A location-resolver unit regression separately checks that unrelated coordinates cannot reuse the choice.
- The About content uses the official spelling **University of Moratuwa**. “Publishes About identity, sources and attribution” checks the rendered name and links. [University of Moratuwa](https://uom.lk/)
- Foggyton’s live fallback omitted the official-warnings line under a provider error. The deterministic fallback now includes it for fog reported by the current-weather tool. The advice test and the post-fix live fallback both showed the reminder. Prompt `weatherwise-chat-5` explicitly covers fog and low visibility.

## Repository layout

```text
frontend/e2e/
  playwright.config.ts, global-setup.ts
  fixtures/  browser, storage, typed API/world clients, records and CSV
  scripts/   stack management, production build, CI summaries and traceability
  specs/     17 files across smoke, journeys, states, security and a11y
backend/test/
  e2e/       gated API launcher
  fakes/     world server, forecasts, places, tiles and model rules
backend/evals/
  dataset/   17 JSONL files, 120 cases
  truth/     independent weather and archive references
  scoring/   claims, expectations, metrics and gates
  schema.ts, thresholds.json
backend/scripts/eval/
  run.ts, reference.ts, report.ts, docs.ts, review.ts, review-sample.ts
```

The prior Step 24 axe helper and Step 25 fake server are reused. The two added npm packages are development-only. The clock, mock script and mock control changes have unit tests verifying production and development ignore the overrides. [Seams and setup](e2e.md) · [Synthetic world](world.md)

## Remaining verification

The browser suite covers the core flows and sampled error states. Detailed variants still open include search suggestions, saved-record paging and export, planner configuration, interrupted streams, rate limit/offline states and keyboard focus. Specs use small intent-level fixtures and direct role-based locators. The Google Maps journey verifies the missing-key state and accessible control surfaces. Real tile rendering and map interactions require a separate browser pass with a Google Maps key. The browser suite uses inert user text and passive safety checks. The exploit payloads and the drill that rendered saved notes as active HTML were omitted.

The persona tests use questions reconstructed from the scenarios described in the brief. The standalone PRD text was unavailable in the workspace, so a verbatim comparison for every PRD question is still unverified. The 120-case corpus includes deterministic fallback, numeric safety and passive boundary checks. [Questions and expectations](../evals/questions.md)

Activate `e2e-smoke` and `ai-eval-deterministic` as required checks. Full Chromium is sharded 2 ways on main, nightly and manual runs, with a merged report. Firefox and WebKit smoke is nightly and non-blocking. Live Gemini runs nightly or manually when `ai-eval` has credentials. See [CI commands and runtime estimates](../ci.md), the [deterministic evaluation](../evals/summary.md) and the [live failure analysis](../evals/summary-live.md).
