# Backend baseline coverage

Coverage includes unexecuted application files. Counts are from Vitest V8.
This run used the pre-existing unit suite before adding tests.

The unit project passed 643 tests in 53 files. The earlier suite used explicit assertions. The expanded lint configuration checks for missing assertions, focused tests and disabled tests.

| Area                        | Statements |  Lines | Functions | Branches |
| --------------------------- | ---------: | -----: | --------: | -------: |
| Global                      |      90.87 |  92.27 |     91.90 |    82.75 |
| app.ts                      |      90.00 |  90.00 |     75.00 |   100.00 |
| config                      |      68.75 |  73.33 |     25.00 |    62.50 |
| db                          |      81.82 |  81.82 |     50.00 |    62.50 |
| docs                        |     100.00 | 100.00 |    100.00 |        — |
| lib                         |      93.46 |  94.81 |    100.00 |    84.34 |
| middleware                  |      93.10 |  92.31 |    100.00 |    90.48 |
| modules/activities          |      98.99 |  99.14 |     99.21 |    92.11 |
| modules/ai/ai.controller.ts |      74.07 |  80.00 |     57.14 |    63.64 |
| modules/ai/ai.routes.ts     |      92.86 |  92.86 |     66.67 |   100.00 |
| modules/ai/ai.service.ts    |     100.00 | 100.00 |    100.00 |        — |
| modules/ai/chat             |      88.68 |  90.89 |     89.74 |    78.59 |
| modules/ai/lib              |      96.62 |  96.92 |     97.22 |    92.26 |
| modules/ai/llm              |      86.58 |  89.45 |     86.96 |    81.09 |
| modules/ai/summary          |      95.24 |  96.00 |    100.00 |    85.08 |
| modules/ai/tools            |      75.14 |  79.57 |     74.49 |    65.20 |
| modules/destinations        |      94.94 |  96.10 |     93.62 |    86.40 |
| modules/export              |      99.31 |  99.26 |     97.56 |    90.24 |
| modules/health              |     100.00 | 100.00 |    100.00 |        — |
| modules/history             |      80.25 |  81.61 |     81.69 |    78.68 |
| modules/locations           |      78.57 |  79.78 |     73.17 |    81.46 |
| modules/travel              |      95.22 |  96.21 |     97.68 |    84.22 |
| modules/weather             |      97.39 |  97.56 |     96.27 |    89.74 |
| routes                      |     100.00 | 100.00 |    100.00 |        — |
| utils                       |     100.00 | 100.00 |    100.00 |   100.00 |

## Coverage targets

Metrics are statements, lines, functions and branches, in that order.

| Area                   | Measured                       | Target            | Result       |
| ---------------------- | ------------------------------ | ----------------- | ------------ |
| Global                 | 90.87 / 92.27 / 91.90 / 82.75  | 85 / 85 / 85 / 78 | Met          |
| Critical engines       | 95.07 / 96.78 / 97.68 / 89.35  | 95 / 95 / 95 / 90 | Below target |
| Services               | 94.16 / 95.65 / 95.68 / 84.28  | 85 / 85 / 85 / 78 | Met          |
| Controllers and routes | 96.25 / 96.74 / 90.79 / 81.25  | 80 / 80 / 80 / 70 | Met          |
| Middleware             | 93.10 / 92.31 / 100.00 / 90.48 | 90 / 90 / 90 / 85 | Met          |

## 25 lowest statement coverage files

- `src/modules/locations/providers/open-meteo-geocoding.provider.ts` 0.00%
- `src/modules/locations/providers/nominatim.provider.ts` 7.69%
- `src/modules/history/history.repository.ts` 13.73%
- `src/modules/ai/summary/summary-prompt.ts` 38.89%
- `src/modules/ai/tools/get-saved-weather.tool.ts` 52.94%
- `src/config/env.ts` 54.55%
- `src/modules/ai/chat/fallback/templates.ts` 56.49%
- `src/modules/ai/tools/resolve-location.tool.ts` 61.54%
- `src/modules/ai/tools/get-hourly-forecast.tool.ts` 63.33%
- `src/modules/ai/tools/get-weather-forecast.tool.ts` 66.67%
- `src/modules/locations/locations.controller.ts` 66.67%
- `src/modules/ai/tools/generate-travel-recommendations.tool.ts` 71.70%
- `src/modules/ai/tools/compare-destinations.tool.ts` 72.22%
- `src/modules/ai/ai.controller.ts` 74.07%
- `src/modules/ai/chat/fallback/fallback.service.ts` 74.36%
- `src/modules/ai/lib/activity-time.ts` 75.00%
- `src/modules/ai/llm/factory.ts` 75.00%
- `src/modules/travel/overview/service.ts` 77.42%
- `src/modules/ai/tools/get-current-weather.tool.ts` 77.78%
- `src/modules/ai/chat/fallback/advice.ts` 78.95%
- `src/modules/ai/tools/activity.tools.ts` 80.00%
- `src/modules/ai/tools/get-historical-weather.tool.ts` 80.00%
- `src/modules/destinations/scoring/drivers.ts` 80.00%
- `src/db/prisma.ts` 81.82%
- `src/modules/ai/tools/registry.ts` 82.67%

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
