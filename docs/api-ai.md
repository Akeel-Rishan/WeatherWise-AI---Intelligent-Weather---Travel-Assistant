# AI configuration and local tools

## `GET /api/ai/status`

Returns the standard success envelope. `data` contains `available`, `provider` (`gemini`, `mock`, or `unconfigured`), `model`, the six `tools`, and `limits.maxToolCallsPerRequest`. Availability describes local configuration. This endpoint sends no request to Gemini and returns no credentials.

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
