# AI chat evaluation

The formal Phase 7.2 gate runs from the repository root with `npm run eval:ai:det` or `npm run eval:ai:live`. Both profiles use synthetic weather and geocoding. See the [methodology](evals/methodology.md), [questions](evals/questions.md), and [deterministic baseline](evals/summary.md). The commands below describe the earlier exploratory evaluator in `backend/`.

From `backend/`, run the opt-in Gemini evaluation with a valid `GEMINI_API_KEY` and your configured `LLM_MODEL`:

```sh
npm run eval:ai -- --delay-ms 1000
npm run eval:ai -- --mock
```

`--now` takes an ISO instant for reproducible local-date interpretation. The live weather provider serves its actual forecast horizon, so old pinned clocks can request dates with partial or missing live data. For deterministic calendar assertions use the unit tests. The mock run uses a fixed current-weather fixture and the demo provider. It checks that the harness runs and scores results. Full corpus expectations require Gemini and are expected to fail for many mock cases.

Cases run serially through the real service and use a fresh session per case. Each case can contain multiple turns. The harness validates expected tool use, clarification, response mode, latency, and forbidden output. The `@first` case choice uses the first option returned by the previous turn. The report includes failed expectations and rejected claim fragments. It is written to an ignored `backend/evals/report-*.json` and summarized in the terminal.

Factual consistency is verified AI-mode replies with zero unsupported claims divided by AI-mode replies that contained a checkable numeric claim. A run with zero checkable replies has an undefined consistency score and fails the gate. Fallback rate uses all completed turns. Latency is per message, with nearest-rank p50 and p95 and the share below eight seconds. The command exits non-zero when consistency is below 95% or p95 exceeds 8,000 ms. It also reports overall and per-category expectation pass rates. The numeric score cannot measure qualitative truth, attribution, or correctness of advice.
