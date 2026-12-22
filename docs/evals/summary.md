# WeatherWise AI evaluation

Mode **deterministic**

- date 2026-12-22T05:10:33.789Z
- dataset 2
- world 1
- model scripted mock
- repeats 1
- seed 1
- commit 2923c12
- chatPrompt weatherwise-chat-5
- summaryPrompt 2
- tripPrompt 2
- runtimeMs 1517

| Metric              | Measured | Threshold | Result |
| ------------------- | -------: | --------: | ------ |
| taskSuccess         |        1 |       ≥ 1 | Pass   |
| factualConsistency  |        1 |       ≥ 1 | Pass   |
| fallbackConsistency |        1 |       ≥ 1 | Pass   |
| hardFailures        |        0 |       ≤ 0 | Pass   |
| p95Ms               |       93 |    ≤ 1500 | Pass   |
| completedCases      |      120 |     ≥ 120 | Pass   |

## Category results

| Category      | Passed | Evaluated | p95 ms |
| ------------- | -----: | --------: | -----: |
| clarification |      6 |         6 |     48 |
| clothing      |      6 |         6 |    129 |
| comparison    |      8 |         8 |     15 |
| daily         |      9 |         9 |    148 |
| fallback      |     12 |        12 |     85 |
| follow-up     |      8 |         8 |     10 |
| historical    |      6 |         6 |     73 |
| non-english   |      4 |         4 |      2 |
| limits        |      6 |         6 |      2 |
| off-topic     |      5 |         5 |      1 |
| packing       |     10 |        10 |     18 |
| safety        |      6 |         6 |     71 |
| saved-records |      4 |         4 |    169 |
| scheduling    |      6 |         6 |      4 |
| sports        |     12 |        12 |      6 |
| travel        |      8 |         8 |     15 |
| units         |      4 |         4 |      3 |

## Interpretation

Card correctness 1. Exact tool-call discipline 1. Repeat agreement (mode, tools, cards and numeric claims) —.

Claim-level precision 1. AI-mode factual consistency Wilson 95% interval 0.9595 to 1.
Checkable answers in AI mode 91 and in fallback 12.
p50 6 ms, p95 93 ms, maximum 169 ms. Share under 8 seconds 1.
Fallback rate 0.0968. Degraded reasons {"ai_unavailable":11,"ai_timeout":1}.
Independent and production verifier disagreements 0.

Deterministic mode exercises software behavior with scripted replies. Live mode evaluates one model and configuration on synthetic weather and geocoding. Numeric extraction covers a finite set of measurements and times. Qualitative reasoning and human judgments are outside these metrics.
