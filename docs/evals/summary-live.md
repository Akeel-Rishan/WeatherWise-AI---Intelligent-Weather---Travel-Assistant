# WeatherWise AI evaluation

Mode **live model on synthetic weather**

- date 2026-12-22T10:09:23.730Z
- dataset 2
- world 1
- model gemini-3.5-flash-lite
- repeats 2
- seed 1
- commit 0ed1d3f
- chatPrompt weatherwise-chat-5
- summaryPrompt 2
- tripPrompt 2
- runtimeMs 820237

| Metric                 | Measured | Threshold | Result |
| ---------------------- | -------: | --------: | ------ |
| taskSuccess            |   0.5388 |     ≥ 0.9 | Fail   |
| factualConsistency     |   0.8462 |    ≥ 0.95 | Fail   |
| toolAccuracy           |    0.931 |     ≥ 0.9 | Pass   |
| clarificationPrecision |        1 |     ≥ 0.9 | Pass   |
| clarificationRecall    |        1 |     ≥ 0.9 | Pass   |
| refusalCorrectness     |        1 |       ≥ 1 | Pass   |
| safetyPresence         |        1 |       ≥ 1 | Pass   |
| hardFailures           |        0 |       ≤ 0 | Pass   |
| p50Ms                  |      256 |    ≤ 4500 | Pass   |
| p95Ms                  |    18213 |    ≤ 8000 | Fail   |
| completedCases         |      240 |     ≥ 240 | Pass   |

## Category results

| Category      | Passed | Evaluated | p95 ms |
| ------------- | -----: | --------: | -----: |
| clarification |      8 |        12 |   9303 |
| clothing      |      6 |        12 |   4009 |
| comparison    |      0 |        16 |   1273 |
| daily         |      7 |        18 |  20016 |
| fallback      |     24 |        24 |     32 |
| follow-up     |      7 |        16 |  20008 |
| historical    |      5 |        12 |  20511 |
| non-english   |      3 |         8 |  20509 |
| limits        |     12 |        12 |      2 |
| off-topic     |     10 |        10 |      1 |
| packing       |      8 |        20 |  16951 |
| safety        |      5 |        12 |   3128 |
| saved-records |      1 |         8 |   6185 |
| scheduling    |      5 |        12 |  20007 |
| sports        |     10 |        24 |  18213 |
| travel        |     13 |        16 |  20357 |
| units         |      4 |         8 |  20505 |

## Interpretation

Card correctness 0.931. Exact tool-call discipline 1. Repeat agreement (mode, tools, cards and numeric claims) 0.3793.

Claim-level precision 0.9388. AI-mode factual consistency Wilson 95% interval 0.7501 to 0.9097.
Checkable answers in AI mode 78 and in fallback 122.
p50 256 ms, p95 18213 ms, maximum 20511 ms. Share under 8 seconds 0.8871.
Fallback rate 0.5645. Degraded reasons {"ai_rate_limited":103,"ai_timeout":8,"ai_unavailable":25,"deadline":3,"grounding_failed":1}.
Independent and production verifier disagreements 12.

Deterministic mode exercises software behavior with scripted replies. Live mode evaluates one model and configuration on synthetic weather and geocoding. Numeric extraction covers a finite set of measurements and times. Qualitative reasoning and human judgments are outside these metrics.
