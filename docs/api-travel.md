# Travel API

The Travel API uses the standard success and error envelopes. All three routes return `Cache-Control: no-store` and are subject to the travel rate limit of 30 requests per minute per IP by default.

| Method and path                    | Response data                                                                                                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET `/api/travel/window?lat=&lon=` | Destination timezone and local date, seven date chips, configured limits and the trip-type activity defaults.                                                                                    |
| POST `/api/travel/plan`            | Resolved local date range, destination, units, day plan, highlights, grouped packing checklist, rain preparation, considerations, alternatives, warnings, scoring version and forecast metadata. |
| POST `/api/travel/plan/overview`   | Narration, AI or template mode, fallback reason, grounding counts, forecast basis and generation time.                                                                                           |

```json
{
  "destination": { "name": "Ella", "latitude": 6.8667, "longitude": 81.0466 },
  "tripType": "hiking_trip",
  "activities": ["hiking", "photography"],
  "preferences": ["avoid_rain"],
  "includeTravelDays": false,
  "when": "next_3_days",
  "unit": "celsius"
}
```

Send either `when` or `startDate` with `days`. A single-day `when` on the HTTP endpoint produces one day. The chat tool accepts a duration alongside a single-day starting keyword and defaults to three days starting tomorrow. Range keywords define their own duration.

The forecast window starts on the destination’s local today and ends six days later. A 400 `VALIDATION_ERROR` can carry the field path and available dates. A cold weather outage returns the weather layer’s 502 or 504. A warm stale forecast can still produce a plan with `meta.stale` set. Model failures return a template overview with a reason and leave the itinerary available. A 429 response carries the existing retry metadata. OpenAPI includes the three public routes and the Ella request example.

`POST /api/ai/dev/trip-overview` accepts the same plan body plus `nowIso`, `skipLlm` and `includeFacts`. It is available only with dev AI routes enabled outside production. With `includeFacts`, the response includes the exact prompt payload, cache status and LLM call count. `GET /api/ai/status` reports trip overview generation, template and grounding-failure counters.

See [Travel Planner rules](travel-planner.md).
