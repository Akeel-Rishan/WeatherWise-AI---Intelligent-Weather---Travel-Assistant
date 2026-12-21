# Step 25 verification

The combined backend suite passed on Node 20.19.5 and PostgreSQL 16. The local CI dry run generated UTC JUnit output and verified the four timezone legs, the integration and contract projects, and Prisma migration drift. The root verification command passed the backend and frontend checks under `CI=true`. GitHub Actions workflow syntax was parsed locally. Hosted execution and actionlint remain unverified.

## Test inventory

| Project     | Files | Passing cases | Location                                                                                        |
| ----------- | ----: | ------------: | ----------------------------------------------------------------------------------------------- |
| Unit        |    58 |           665 | `backend/src`, `backend/scripts`, `backend/test/unit`, `backend/test/guards`                    |
| Integration |     3 |            13 | `backend/test/history.integration.test.ts`, `backend/test/integration`, `backend/test/security` |
| Contract    |     1 |            18 | `backend/test/contract`                                                                         |
| Perf        |     1 |             1 | `backend/test/perf`, opt-in                                                                     |

The combined suite took 42.70 seconds. Unit runs took 19.53–23.69 seconds across the four timezones. Kathmandu and Chatham spot checks each passed 33 cases. The isolated integration project passed with `--detectAsyncLeaks` in 20.97 seconds and emitted no leak report. Prisma reported no schema difference after applying the two migrations.

| Shuffle seed | Passed | Failed | Runner time |
| -----------: | -----: | -----: | ----------: |
|   1636210641 |    678 |      0 |     22.96 s |
|   1389720936 |    678 |      0 |     25.15 s |
|    602995233 |    678 |      0 |     31.72 s |
|    291281600 |    678 |      0 |     31.23 s |
|    668936746 |    678 |      0 |     25.91 s |

An earlier shuffle returned HTTP 429 from the order-dependent historical route fixture. The fixture now advances its test clock between cases so the module-level limiter starts a fresh window. Seed `2057143819` passed on replay. The original trip matrix case also hit the default timeout in a contended Node 20 coverage run. The suite now reports each fixture independently and passed the next Node 20 coverage run. These were test issues. No production behavior fixes were needed.

## Failure drills

| Temporary change                                   | Test that failed                                                              | Restored result |
| -------------------------------------------------- | ----------------------------------------------------------------------------- | --------------- |
| Raise the warm-jacket cutoff to 15°C               | Includes the warm jacket at 14°C but excludes it at 14.1°C                    | Pass            |
| Raise grounding temperature tolerance to 2°C       | Accepts the temperature tolerance boundary and rejects temperatures beyond it | Pass            |
| Change trip-score weights to 50/50                 | Weights the weakest trip day at 30 percent                                    | Pass            |
| Move the recent-data start onto the archive cutoff | Assigns the inclusive archive cutoff exactly once with no gaps                | Pass            |

The contract suite rejects a wrong-type field in a copy of each selected real HTTP response and detects a removed schema property. See the [coverage gaps](known-gaps.md) for the skipped drills.

| Provider scenario                    | Expected and observed                                                              |
| ------------------------------------ | ---------------------------------------------------------------------------------- |
| Transient 503                        | Second attempt succeeded. Readiness returned 200.                                  |
| Malformed response                   | HTTP 502 returned a generic envelope. The next request recovered.                  |
| Hung forecast with a stale entry     | Timeout served `X-Cache: STALE`. The next request refreshed with `MISS`.           |
| Ten simultaneous equivalent requests | Exactly one upstream forecast request.                                             |
| Archive outage after saving          | Saved record, notes update and JSON export remained available. Deletion succeeded. |

The representative privacy integration case checked public response fields and info log output. The unit network guard blocked the example.com fetch and checked that no Gemini key was available. Loopback servers close during teardown. The suite did not exercise a production-style shutdown of the API process.

## Performance

Windows on an AMD Ryzen 7 5800H with 16 logical processors. Warm seven-day trip calculation took 13.44 ms p95 against a 150 ms reporting budget. The local load smoke issued 6,617 requests with 50 clients over 15 seconds. It recorded 202.05 ms p95, zero HTTP errors and two upstream calls. Runs used deterministic weather and location fixtures, with no live provider latency.
