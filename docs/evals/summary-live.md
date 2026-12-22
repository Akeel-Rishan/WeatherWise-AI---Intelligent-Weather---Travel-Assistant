# Live Gemini evaluation

The first run completed 240 cases, two repeats of the 120-case dataset, with `gemini-3.5-flash-lite` and prompt `weatherwise-chat-4`. Weather, dates, archives and locations came from the local synthetic world. Gemini was the only external service. The run took 20 minutes 3 seconds. Gates used 232 case executions, with eight language executions reported separately.

| Metric                     |  Baseline |     Target | Gate |
| -------------------------- | --------: | ---------: | ---- |
| Task success               |    71.12% |      ≥ 90% | Fail |
| Answer factual consistency |    55.56% |      ≥ 95% | Fail |
| Tool selection             |    94.40% |      ≥ 90% | Pass |
| Clarification precision    |      100% |      ≥ 90% | Pass |
| Clarification recall       |      100% |      ≥ 90% | Pass |
| Correct off-topic refusals |      100% |       100% | Pass |
| Safety reminder            |    91.67% |       100% | Fail |
| Hard failures              |         0 |          0 | Pass |
| p50                        |  2,566 ms | ≤ 4,500 ms | Pass |
| p95                        | 13,840 ms | ≤ 8,000 ms | Fail |

The factual consistency Wilson 95% interval was **47.14–63.67%** across 135 checkable AI responses. Claim precision was **70.09%**. The maximum was 20,509 ms and **78.63%** finished under eight seconds. **33.87%** of gated turns used fallback, including 24 intentionally simulated provider errors. The recorded reasons were 49 rate limits, 28 unavailable, four timeouts, two deadlines and one grounding failure. There were 60 numeric verifier disagreements.

## Failure breakdown

| Category                     | Passed / total | Observed issue                                                                                                                                              |
| ---------------------------- | -------------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clarification                |         0 / 12 | Seven correct clarification responses used the standalone resolver. The original expectation required the weather tool. The other five executions degraded. |
| Comparison                   |         8 / 16 | Seven rate limits and one production grounding fallback. Some accepted answers named a rain peak time missing from the original evaluator reference.        |
| Daily                        |        15 / 18 | Two tool/card expectation failures among three failed executions. Additional mode failures included a rate limit and provider unavailability.               |
| Historical                   |         6 / 12 | All six failed executions were rate-limited and lacked the required numeric claim. Three also missed the expected tool and card.                            |
| Packing                      |        19 / 20 | One unavailable response. The trip reference omitted the API’s slot times, rain chances and scores.                                                         |
| Safety                       |         6 / 12 | Four rate limits, one deadline, and one incompatible tool/card response. Foggyton’s fallback omitted the warnings line in one run.                          |
| Saved records                |          7 / 8 | One unavailable response. The original reference had no archived readings for the seeded records.                                                           |
| Scheduling                   |         5 / 12 | Seven rate limits. The original weather reference omitted times from hourly rain measurements.                                                              |
| Sports                       |         5 / 24 | Eighteen rate limits and one timeout. Independently retrieved activity block and best-window times were absent from the original numeric reference.         |
| Travel                       |        13 / 16 | One rate limit, one unavailable response and one deadline. Numeric references had the same incomplete slot coverage as packing.                             |
| Units                        |          7 / 8 | One rate limit.                                                                                                                                             |
| Informational language cases |          5 / 8 | Two rate limits and one timeout.                                                                                                                            |

Clothing (12/12), follow-ups (16/16), deliberate fallback (24/24), limits (12/12) and off-topic (10/10) met their task expectations. Some passing tasks still failed the independent numeric check. For example, a clothing reply described the current Nuwara Eliya temperature as 15.5°C and also said temperatures sat below 14°C. The independent checker flagged the second value, which is distinct from the observed 12°C daily low.

## Changes and verification

Dataset version 2 added references for observed cloud cover, forecast rain times, saved histories, and planner scores and times from their HTTP endpoints. It accepts either registered tool that correctly returns location ambiguity. The original 240 answers were replayed against those revised expectations without another model call. Task success was **74.14%**, factual consistency **89.63%** (Wilson 95% **83.34–93.72%**), and claim precision **96.44%**. Numeric verifier disagreements fell from **60 to 14**. The replay passed **97.41%** of applicable card checks and **100%** of specified exact tool-call counts. Exact signature agreement across repeated cases was **31.90%**. Latency and safety results stayed the same because the replies were unchanged.

The product fallback now includes a specific official-warnings reminder when current conditions are foggy, and prompt `weatherwise-chat-5` explicitly names fog and low visibility. A 12-case live follow-up returned `ai_unavailable` for every case. The Foggyton fallback displayed the required reminder. The follow-up cannot establish a model-quality improvement. The gated thresholds remain the same.

For the next live run, space requests out or use a Gemini project with enough quota for two serial passes. If latency stays high, measure input size and model time per tool, then compare a smaller payload and another model configuration against the same fixtures. Keep the missing historical measurements and the remaining factual disagreements in the review sample.

The 20-answer review packet was generated at `reports/eval-live/review.md` with a corresponding CSV template. [Human review instructions](human-review.md) · [Evaluation methodology](methodology.md)
