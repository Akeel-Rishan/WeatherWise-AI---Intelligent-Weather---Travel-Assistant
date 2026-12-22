# AI configuration and local tools

`compareDestinations` accepts an array of two to five place names, region-qualified names, coordinate strings or `here`, with optional catalog activity, forecast `when`, and duration. It defaults to sightseeing over the next three days. Ambiguity identifies the relevant place and location candidates. See [the comparison API](api-compare.md).

`calculateActivityScore` accepts a location, catalog activity and one forecast day. `findBestTimeWindow` accepts the same location and activity plus a range of up to seven forecast days and an optional duration of 1–6 hours. The tools return scores, reasons and warning flags from [the Activity Planner](api-activities.md).

## Daily summary

`GET /api/ai/summary?lat=6.9271&lon=79.8612&unit=celsius` accepts latitude, longitude, and a temperature unit, including Celsius by default. The success envelope contains text, title, period, tips, grounding, mode, forecast basis and generation time. `X-Cache` identifies a hit, miss or coalesced request. The default limit is 30 requests per minute per IP. A provider failure still returns a forecast-derived template. Weather failures use the usual 502 or 504 envelopes.

`POST /api/ai/dev/summary` accepts coordinates, unit, and optional `nowIso`, `skipLlm`, `skipCache`, and `includeFacts`. It requires `ENABLE_AI_DEV_ROUTES=true` outside production. The `ai:summary` and `eval:summary` scripts support local checks. [Summary facts, limits and examples](./ai-summary.md)

## `GET /api/ai/status`

Returns the standard success envelope. `data` contains `available`, `provider` (`gemini`, `mock`, `unconfigured`, or `disabled-by-config`), `model`, registered tools and `limits.maxToolCallsPerRequest`. Metrics include `globalDailyMessages` and `globalDailyRejected`. `AI_ENABLED=false` uses deterministic answers and templates, and `mode=template` requests a deterministic daily summary for one call. Status sends no request to Gemini and returns no credentials. The separate process-wide chat cap returns HTTP 429 and Retry-After until UTC midnight.

## Development routes

Set `ENABLE_AI_DEV_ROUTES=true` outside production. These routes return 404 whenever disabled, including all production environments. They are outside the public OpenAPI document, rate limited to 30 requests per minute per IP (plus the global limit), and use `Cache-Control: no-store`.

- `GET /api/ai/dev/tools` returns the declarations and JSON Schemas in the success envelope.
- `POST /api/ai/dev/tools/:name` accepts `{ "args": { … }, "context": { "unit": "celsius", "defaultLocation": { … }, "nowIso": "2026-12-19T03:00:00Z" } }`. All context fields are optional. `defaultLocation` accepts name, latitude, longitude, and optional timezone and countryCode. A valid request returns the raw ToolResult at HTTP 200, including semantic tool failures. An invalid request envelope returns HTTP 400.

From `backend/` in a shell that preserves JSON argument quotes:

```sh
npm run ai:tool -- getHourlyForecast '{"location":{"query":"Colombo"},"when":"tomorrow","fromHour":16,"toHour":21}'
npm run smoke:ai
```

The CLI runs tools directly with no dev server. It reports formatted JSON, compact UTF-8 bytes, and a rough token estimate of bytes divided by four. The Gemini smoke command deliberately makes real model requests when the provider is configured. It covers a plain generation, the Colombo weather round trip, place ambiguity, and an out-of-range forecast.

[Provider and tool architecture](./ai-architecture.md)

## Chat endpoints

- `POST /api/ai/chat` returns `{ "success": true, "data": ChatResponse }`.
- `POST /api/ai/chat/stream` accepts the same body and returns SSE status events, followed by a final response or an error. Error responses before streaming use the existing JSON envelope.
- `DELETE /api/ai/sessions/:id` returns `{ "success": true, "data": { "id": "…", "deleted": true } }`. A missing session returns `deleted: false`.

```sh
curl -sS -H 'Content-Type: application/json' \
  --data '{"message":"Will it rain in Colombo, Sri Lanka tomorrow?"}' http://localhost:4000/api/ai/chat

curl -N -H 'Content-Type: application/json' \
  --data '{"message":"What is the forecast for Kandy, Sri Lanka?"}' http://localhost:4000/api/ai/chat/stream

curl -sS -X DELETE http://localhost:4000/api/ai/sessions/00000000-0000-4000-8000-000000000000
```

The default limit is ten chat or session requests per minute per IP and 200 accepted messages per UTC day. A daily limit response includes `Retry-After` and `error.details.retryAfterSeconds`. A simultaneous turn on the same session returns 409. A full global concurrency gate returns 503. When the session turn cap is reached, the client should offer New chat. `GET /api/ai/status` includes count and rolling latency metrics alongside configuration status. [Client types and SSE grammar](./ai-chat-contract.md)

## Weather-aware trip planning

`generateTravelRecommendations` takes a destination, optional trip type, activity array, preferences, dates and optional arrival or return slots. It resolves the place before reading its forecast and defaults to a three-day sightseeing trip starting tomorrow. Explicit ranges take precedence over the day count. The tool returns the itinerary, packing essentials and warnings from the deterministic service.

`GET /api/ai/status` adds `tripOverviewsGenerated`, `tripOverviewTemplate` and `tripOverviewGroundingFails`. The development-only inspection route is described in the [Travel API](api-travel.md).
