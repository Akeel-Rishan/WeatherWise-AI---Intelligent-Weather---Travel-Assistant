# Destination comparison

The Compare tab scores the same calendar dates for two to five locations. It reuses the Activity Planner's metric forecast bundles, activity rules, daylight eligibility, per-hour scores, best windows and warning logic. Each destination uses its own local clock and sunrise and sunset. Conversion to the requested temperature unit happens when producing display values.

## Dates and cache

Date presets use the first destination's local calendar. A custom date range uses the supplied calendar dates. The resulting dates must fit every available destination's seven-day forecast. The shared window is the latest of the local start dates through the earliest of the local end dates. A local date equal to today uses only remaining eligible hours for that destination.

When the first destination has no accessible forecast, presets use the first available destination in the requested order. The result identifies this change in its notes. The shared window covers the available forecasts and the result lists failed destinations.

Forecast requests reuse the two-decimal cell cache. Two places in the same forecast cell are rejected even when they have different display names. The backend runs up to three concurrent weather lookups by default and shares those slots across comparisons.

## Scores and confidence

A day's score is its best qualifying activity window. Unscored days reduce coverage and are omitted from the score calculation. A trip score is 70% of the average scored day plus 30% of the weakest scored day, rounded once. For day scores of 90, 80 and 40, the average is 70 and the score is `round(0.7 × 70 + 0.3 × 40) = 61`.

Confidence uses the weakest scored day. Coverage below 60% caps it at Low. The winner's confidence uses the lower confidence of the top two destinations. The horizon notice uses each destination's local date. The individual day confidence uses the Activity Planner's downgrade from day four.

Rank by score descending, peak rain chance ascending, weakest-day score descending, coverage descending, then original input order. Missing rain peaks sort after measured values. Unavailable and insufficient-data destinations rank after scored destinations. Fewer than two scored destinations results in a 502 with their status in the details.

| Margin      | Strength          |
| ----------- | ----------------- |
| 0–2         | Too close to call |
| 3–7         | Slight edge       |
| 8 and above | Clear winner      |

These values use the defaults for `COMPARE_TIE_MARGIN` and `COMPARE_CLEAR_MARGIN`. The tie-breakers still order tied entries.

## Weather rows and reasons

Weather metrics use eligible hours. Rain chance is the maximum with its average as detail. Precipitation is the total, temperature is average air temperature with its min and max as detail, humidity and wind are averages, and UV is the highest daylight reading. Suitability uses the trip score. The temperature row highlights the highest mean temperature factor score, the suitability row highlights the highest score, and the other rows highlight the lowest value. Equal values share the marker. Missing metrics and unranked destinations are excluded from best-cell selection.

The weighted difference between two destinations is each activity factor's weight multiplied by the difference in its mean hourly scores. A driver needs at least three weighted points and weather measurements on both sides. The winner gets up to two drivers per ranked competitor. The main explanation uses the runner-up comparison. Each other destination can have one trade-off. Temperature trade-offs describe warmer or cooler average air temperatures.

Hazards retain the local dates on which they occur. Thunderstorms, heavy rain and strong gusts trigger the official-warning reminder. Suitability scores are planning estimates based on forecast data. They are not a safety guarantee.

See [the Activity Planner scoring model](activity-scoring.md) and [the comparison API](api-compare.md).
