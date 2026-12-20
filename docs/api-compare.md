# Destination comparison API

`POST /api/destinations/compare` runs a read-only calculation and returns `Cache-Control: no-store`. The response uses the standard WeatherWise success and error envelopes.

```json
{
  "destinations": [
    { "name": "Ella", "latitude": 6.8667, "longitude": 81.0466 },
    { "name": "Kandy", "latitude": 7.2906, "longitude": 80.6337 },
    { "name": "Nuwara Eliya", "latitude": 6.9497, "longitude": 80.7891 }
  ],
  "activity": "sightseeing",
  "when": "this_weekend",
  "unit": "celsius"
}
```

Use either the forecast `when` grammar or both ISO calendar dates `startDate` and `endDate`. A range can cover one to seven days. `durationHours` can override the profile default with 1–6 hours. `unit` defaults to `celsius`. Each destination can include `admin1`, `country`, and `countryCode`. The displayed coordinates are rounded to four decimals.

| Field                                                 | Contents                                                                                                                                                                        |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `activity`                                            | Profile identity, display name and effective duration                                                                                                                           |
| `range`, `availableWindow`                            | Resolved calendar dates and common forecast bounds                                                                                                                              |
| `destinations`                                        | Ranked entries followed by unranked entries, retaining each input index. Includes status, score, confidence, days scored, observed weather aggregates, reasons and hazard dates |
| `ranking`, `leader`, `winner`                         | Ordered input indices, leading index, and strength, margin, headline, reasons and confidence                                                                                    |
| `winnerVs`, `tradeoffs`                               | Pairwise server-generated explanations                                                                                                                                          |
| `rows`, `dayMatrix`                                   | Server-formatted metric cells and daily scores with best markers                                                                                                                |
| `unit`, `units`                                       | Requested display units                                                                                                                                                         |
| `notes`, `horizonNote`, `rules`, `meta`, `disclaimer` | Limitations, weights, formula, provenance, stale flags and planning estimate                                                                                                    |

Duplicate forecast cells, malformed dates and inputs outside a destination's forecast window return `400 VALIDATION_ERROR`. The error's details contain field paths and may contain common window bounds. Fewer than two ranked destinations returns `502 UPSTREAM_ERROR`, with the affected destination statuses. Partial weather failures preserve the successful comparison when at least two destinations remain rankable. A stale cache is served according to the shared weather policy and is marked as saved data.

The default comparison limit is 30 requests per minute per IP in addition to the global limit. Configure `COMPARE_MAX_DESTINATIONS`, `COMPARE_RATE_LIMIT_MAX`, `COMPARE_UPSTREAM_CONCURRENCY`, `COMPARE_TIE_MARGIN`, and `COMPARE_CLEAR_MARGIN` in the backend environment. Schemas and a trimmed example are available in `/api/docs.json`. See [ranking and aggregation](destination-comparison.md).
