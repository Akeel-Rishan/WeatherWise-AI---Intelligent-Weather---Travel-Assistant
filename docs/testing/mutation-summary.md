# Mutation testing

Windows, AMD Ryzen 7 5800H, Node 22.22, Stryker 9.6.1 with two workers. The three-module first pass took 5m 09s. The incremental follow-up took 1m 58s. The broader opt-in scope remains available for a longer run.

| Module                   | First score | Final score | Killed | Survived |
| ------------------------ | ----------: | ----------: | -----: | -------: |
| Destination trip scoring |      90.32% |      96.77% |     30 |        1 |
| Historical date range    |      94.87% |      97.44% |     76 |        2 |
| Weather units            |      96.23% |        100% |     53 |        0 |
| Total                    |      94.44% |      98.15% |    159 |        3 |

The follow-up caught coverage confidence at exactly 60%, the all-missing score coverage object, the first supported archive date, a recent range starting after the cutoff, absent whole-number measurements, and a floating-point half step.

Two surviving date comparisons pick the same date on both sides of the equality boundary. The third replaces the exported score formula description with an empty string. The exact formula has a direct assertion. The final incremental report reused the earlier static-mutant result for that literal, so it is counted as surviving.

The focused run excludes test files that read outside Stryker's backend-only sandbox. Security defenses are outside the mutation scope. No Stryker disable directives were added. JSON and HTML artifacts are in `reports/mutation/`.

```powershell
npm run test:mutation --prefix backend -- --mutate 'src/modules/destinations/scoring/trip-score.ts,src/modules/weather/lib/date-range.ts,src/modules/weather/lib/units.ts'
```
