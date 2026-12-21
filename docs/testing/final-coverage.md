# Backend final coverage

Coverage includes unexecuted application files. Counts are from Vitest V8.
The final run merged unit, Postgres integration and contract coverage.

| Area                        |      Statements |           Lines |       Functions |        Branches |
| --------------------------- | --------------: | --------------: | --------------: | --------------: |
| Global                      |   90.87 → 92.17 |   92.27 → 93.65 |   91.90 → 93.56 |   82.75 → 83.24 |
| app.ts                      |   90.00 → 95.00 |   90.00 → 95.00 |   75.00 → 87.50 | 100.00 → 100.00 |
| config                      |   68.75 → 75.00 |   73.33 → 80.00 |   25.00 → 50.00 |   62.50 → 62.50 |
| db                          |   81.82 → 81.82 |   81.82 → 81.82 |   50.00 → 50.00 |   62.50 → 62.50 |
| docs                        | 100.00 → 100.00 | 100.00 → 100.00 | 100.00 → 100.00 |           — → — |
| lib                         |   93.46 → 94.77 |   94.81 → 95.56 | 100.00 → 100.00 |   84.34 → 85.54 |
| middleware                  |   93.10 → 93.10 |   92.31 → 92.31 | 100.00 → 100.00 |   90.48 → 90.48 |
| modules/activities          |   98.99 → 98.99 |   99.14 → 99.14 |   99.21 → 99.21 |   92.11 → 92.11 |
| modules/ai/ai.controller.ts |   74.07 → 74.07 |   80.00 → 80.00 |   57.14 → 57.14 |   63.64 → 63.64 |
| modules/ai/ai.routes.ts     |   92.86 → 92.86 |   92.86 → 92.86 |   66.67 → 66.67 | 100.00 → 100.00 |
| modules/ai/ai.service.ts    | 100.00 → 100.00 | 100.00 → 100.00 | 100.00 → 100.00 |           — → — |
| modules/ai/chat             |   88.68 → 88.68 |   90.89 → 90.89 |   89.74 → 89.74 |   78.59 → 78.59 |
| modules/ai/lib              |   96.62 → 96.62 |   96.92 → 96.92 |   97.22 → 97.22 |   92.26 → 92.26 |
| modules/ai/llm              |   86.58 → 87.01 |   89.45 → 89.95 |   86.96 → 89.13 |   81.09 → 81.09 |
| modules/ai/summary          |   95.24 → 95.24 |   96.00 → 96.00 | 100.00 → 100.00 |   85.08 → 85.08 |
| modules/ai/tools            |   75.14 → 75.14 |   79.57 → 79.57 |   74.49 → 74.49 |   65.20 → 65.20 |
| modules/destinations        |   94.94 → 94.94 |   96.10 → 96.10 |   93.62 → 93.62 |   86.40 → 86.40 |
| modules/export              |   99.31 → 99.31 |   99.26 → 99.26 |   97.56 → 97.56 |   90.24 → 90.24 |
| modules/health              | 100.00 → 100.00 | 100.00 → 100.00 | 100.00 → 100.00 |           — → — |
| modules/history             |   80.25 → 94.96 |   81.61 → 96.41 |  81.69 → 100.00 |   78.68 → 88.97 |
| modules/locations           |   78.57 → 91.84 |   79.78 → 93.44 |   73.17 → 90.24 |   81.46 → 82.78 |
| modules/travel              |   95.22 → 95.22 |   96.21 → 96.21 |   97.68 → 97.68 |   84.22 → 84.66 |
| modules/weather             |   97.39 → 97.39 |   97.56 → 97.56 |   96.27 → 96.27 |   89.74 → 90.32 |
| routes                      | 100.00 → 100.00 | 100.00 → 100.00 | 100.00 → 100.00 |           — → — |
| utils                       | 100.00 → 100.00 | 100.00 → 100.00 | 100.00 → 100.00 | 100.00 → 100.00 |

## Coverage targets

Metrics are statements, lines, functions and branches, in that order.

| Area                   | Measured                       | Target            | Result       |
| ---------------------- | ------------------------------ | ----------------- | ------------ |
| Global                 | 92.17 / 93.65 / 93.56 / 83.24  | 85 / 85 / 85 / 78 | Met          |
| Critical engines       | 95.07 / 96.78 / 97.68 / 89.44  | 95 / 95 / 95 / 90 | Below target |
| Services               | 94.16 / 95.65 / 95.68 / 84.28  | 85 / 85 / 85 / 78 | Met          |
| Controllers and routes | 97.12 / 97.63 / 92.11 / 82.50  | 80 / 80 / 80 / 70 | Met          |
| Middleware             | 93.10 / 92.31 / 100.00 / 90.48 | 90 / 90 / 90 / 85 | Met          |

## 25 lowest statement coverage files

- `src/modules/ai/summary/summary-prompt.ts` 38.89%
- `src/modules/ai/tools/get-saved-weather.tool.ts` 52.94%
- `src/modules/ai/chat/fallback/templates.ts` 56.49%
- `src/modules/ai/tools/resolve-location.tool.ts` 61.54%
- `src/modules/locations/providers/nominatim.provider.ts` 61.54%
- `src/modules/ai/tools/get-hourly-forecast.tool.ts` 63.33%
- `src/config/env.ts` 63.64%
- `src/modules/ai/tools/get-weather-forecast.tool.ts` 66.67%
- `src/modules/ai/tools/generate-travel-recommendations.tool.ts` 71.70%
- `src/modules/ai/tools/compare-destinations.tool.ts` 72.22%
- `src/modules/ai/ai.controller.ts` 74.07%
- `src/modules/ai/chat/fallback/fallback.service.ts` 74.36%
- `src/modules/ai/lib/activity-time.ts` 75.00%
- `src/modules/travel/overview/service.ts` 77.42%
- `src/modules/ai/tools/get-current-weather.tool.ts` 77.78%
- `src/modules/ai/chat/fallback/advice.ts` 78.95%
- `src/modules/ai/tools/activity.tools.ts` 80.00%
- `src/modules/ai/tools/get-historical-weather.tool.ts` 80.00%
- `src/modules/destinations/scoring/drivers.ts` 80.00%
- `src/db/prisma.ts` 81.82%
- `src/modules/history/history.repository.ts` 82.35%
- `src/modules/ai/tools/registry.ts` 82.67%
- `src/modules/ai/llm/schema-convert.ts` 83.33%
- `src/modules/ai/chat/input.ts` 84.62%
- `src/modules/ai/llm/gemini.provider.ts` 85.25%

## Uncovered critical branch locations

- `src/middleware/errorHandler.ts` 25–27, 59–62
- `src/modules/activities/scoring/reasons.ts` 42, 69, 98, 112, 114, 129, 140, 141
- `src/modules/activities/scoring/score-hour.ts` 15, 20, 72, 80
- `src/modules/activities/scoring/windows.ts` 73
- `src/modules/ai/chat/fallback/router.ts` 42, 52, 97, 115–116, 115, 120, 137, 142, 158, 172
- `src/modules/ai/chat/grounding/ranking-check.ts` 28, 38, 41, 42
- `src/modules/ai/chat/orchestrator.ts` 94, 105, 117, 134–141, 133, 186, 212, 218, 228, 237, 240, 241–247, 248–249, 252, 259–261, 326–327, 328–332, 352, 354–355, 370, 380, 387, 388, 390, 402, 403–406, 421, 442–443, 442, 472–475, 478, 493
- `src/modules/ai/chat/session-store.ts` 62–65, 72, 87
- `src/modules/ai/lib/activity-time.ts` 26
- `src/modules/ai/lib/location-ref.ts` 159, 198, 208–211, 219–220, 229
- `src/modules/ai/lib/when-parser.ts` 92, 130
- `src/modules/destinations/scoring/rank.ts` 11, 12, 20
- `src/modules/destinations/scoring/validate-range.ts` 24, 27, 31, 38, 39, 41, 42, 59, 63, 69
- `src/modules/export/csv.ts` 20, 41
- `src/modules/travel/overview/verify.ts` 34
- `src/modules/travel/packing/quantities.ts` 6
- `src/modules/weather/lib/time.ts` 107
- `src/modules/weather/lib/units.ts` 11
