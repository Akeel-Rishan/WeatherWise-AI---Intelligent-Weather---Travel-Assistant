# AI evaluation methodology

The formal dataset has 120 cases in 17 categories. The same local world serves production weather, archive and geocoding adapters. The selected model receives only the synthetic fixture context. Deterministic mode uses the browser suite’s scripted provider rules and explicit timeout or unavailable modes. Live mode uses the configured Gemini model. Four language cases are informational.

## Reference values

Weather expectations are computed from provider-side current, hourly and daily columns. The archive checks read raw fixture columns and compute means and totals independently. The truth module has no imports from production scoring, mapping or grounding. For planner scores, comparison winners and trip readings, the harness requests the corresponding deterministic HTTP endpoints separately from the conversation’s tool calls.

The independent answer extractor classifies temperatures, ratios, rain amounts, speeds, pressure, UV, scores and clock times. Standard tolerances are 0.6 for temperature, speed, millimeters, UV and pressure, 1 for percentages and scores, and the same hour for time claims. A unit match is required when the answer names the unit. A corpus test cross-checks both extractors on 300 supported numeric sentences.

## Metrics and gates

- Task success is the proportion of gated cases that satisfy their stated expectations. Tool accuracy, clarification precision and recall, refusal correctness and safety-line presence are reported separately.
- Card correctness uses only cases with card expectations. Exact tool-call discipline uses only cases that specify call counts. Repeat agreement compares the reply mode, tools, card types and sets of numeric claims across repeats of the same case.
- Answer factual consistency is the proportion of answers with at least one checkable claim whose checkable claims all match reference data. AI and fallback answers have separate denominators. Claim precision counts all matched claims over all extracted claims.
- Nearest-rank latency is inclusive of tool work. Deterministic latency describes system overhead. Live timing includes Gemini. Reports include p50, p95, maximum and the share below eight seconds.
- Hard failures include execution errors, disallowed tools, private markers, active markup, wrong temperature units, configured venue markers and unsupported numbers in fallback. The report also compares the independent numeric verdict to production grounding for checkable AI answers.
- Proportion uncertainty is reported using the Wilson 95% interval. The deterministic gates require clean runs, 100% task and factual consistency, correct fallback and p95 at most 1,500 ms. Live thresholds use the PRD targets and the selected profile in `backend/evals/thresholds.json`.

The independent numeric matcher establishes that a value appears among the relevant reference measurements. It cannot resolve every relationship between a value, place, date and qualifier in natural language. Qualitative reasoning, advice usefulness and tone are outside the automated score. The simple venue heuristic covers named fixture markers. The deterministic scores describe repeatable behavior of the application and fixtures. Live results describe one model configuration on a small synthetic world.

The initial live baseline exposed an incomplete reference set for planner scores, slot boundaries, rain peaks, cloud cover and saved historical readings. Dataset version 2 reads those values from the raw fixtures or the matching planner API. Clarification cases accept either of the two registered tools that returned the same ambiguity candidates. See the [live report](summary-live.md) for baseline, replay and follow-up results.

## Running

```powershell
npm run db:test:up
npm run eval:ai:det -- --write-summary
npm run eval:ai:live -- --repeats 2 --write-summary
npm run eval:ai:docs
```

The four saved-record cases use the disposable database. Set `DATABASE_URL_TEST` when the Compose default is unsuitable. Live mode reads `GEMINI_API_KEY` and `LLM_MODEL` from the environment or the backend environment file. `--allow-skip` permits a successful early exit when credentials are absent. Both profiles route weather and location calls to loopback. Live mode allows only the Gemini hostname in addition to loopback.

Use `--cases 'daily-*'`, `--category`, `--repeats`, `--seed`, `--report-dir` or `--verbose` to focus a run. Reports contain `results.jsonl`, `summary.json`, `report.md` and `junit.xml`. The committed summary is the deterministic baseline. Requested live summaries are written separately.
