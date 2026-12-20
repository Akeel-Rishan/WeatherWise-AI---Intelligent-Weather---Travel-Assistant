# WeatherWise AI provider and tools

The provider layer, tool registry, and existing data services are independent. The provider sends and receives normalized conversation messages. The registry exposes six read-only declarations, validates model arguments, and executes the selected handler with caller-provided context. Handlers call the same location, weather, and saved-history services as the HTTP API. Tools are framework-agnostic and can be wrapped later. Step 5.2 owns the production loop, system instruction, session state, and chat rate limits.

## Provider and configuration

`@google/genai` 2.32.0 preserves the backend's Node 20 support. The Gemini provider creates the SDK client on the first generation. Set `LLM_PROVIDER=gemini`, `GEMINI_API_KEY`, and `LLM_MODEL` in `backend/.env` to enable it. The env example lists `gemini-2.5-flash` as a starting point. Verify model availability and function calling in your Google AI Studio project. A missing credential or model leaves the provider unconfigured. Use `LLM_PROVIDER=mock` for the local Colombo demo. Health and readiness are independent of model configuration and availability.

The adapter calls the SDK's `models.generateContent` API. It timestamps a single overall deadline for each generation and disables SDK retries. It can retry a network or 5xx failure once, and only retries 429 when Google provides a retry delay that fits the deadline. Authentication failures are logged without serializing the SDK error. System instructions, prompts, tool arguments, results, and model text are omitted from info logs. `LLM_DEBUG_LOG=true` allows at most a 200-character excerpt of system, conversation, and response text in debug logs with the configured key redacted.

Function declarations use Zod 4 JSON Schema projected onto Gemini's subset. The adapter inlines local references, omits `$schema`, `additionalProperties`, and format hints, and preserves descriptions, required fields, and simple constraints. The tool registry enforces strict objects and cross-field rules. Gemini's thought signatures stay on the original parts in the provider. The caller should echo the returned tool-call objects in the following assistant turn, in their original order, then append tool results in that same order with matching IDs. This retains provider metadata while the in-memory turn is alive. Conversation persistence is a later concern. [Gemini function calling](https://ai.google.dev/gemini-api/docs/function-calling)

## Tool catalogue

| Tool                   | Example arguments                                                                  | Returned data                                                                        |
| ---------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `resolveLocation`      | `{"query":"London, Ontario","limit":3}`                                            | Resolved place with alternatives, an ambiguous candidate list, or no match           |
| `getCurrentWeather`    | `{"location":{"query":"here"}}`                                                    | Local observation, condition, temperature, wind, rain chance, humidity, and high/low |
| `getWeatherForecast`   | `{"location":{"query":"Ella, Sri Lanka"},"when":"this_weekend"}`                   | Daily conditions, highs/lows, precipitation, wind, UV, and sunrise/sunset            |
| `getHourlyForecast`    | `{"location":{"query":"Colombo"},"when":"tomorrow","fromHour":16,"toHour":21}`     | Date, local hourly rows, and a summary of the returned rows                          |
| `getHistoricalWeather` | `{"location":{"latitude":6.9271,"longitude":79.8612},"when":"last_7_days"}`        | Date range, deterministic summary and statistics, and daily rows for up to 14 days   |
| `getSavedWeather`      | `{"query":"Colombo","limit":3}` or `{"id":"f512bb89-1433-48fe-a87e-26142fdaf39e"}` | Saved records with timestamps, statistics, untrusted notes, and each record's unit   |

The caller sets the active unit and optional selected location. Weather tools treat missing readings as null. Historical records retain the stored unit. A trusted caller supplies `savedRecordIds` for direct ID lookup. The future orchestrator must populate that set only from IDs supplied by the caller or returned by a prior authorized list operation. The dev endpoint and CLI accept IDs from their explicit human-supplied arguments. Saved weather reads go through the history service and make no weather-provider calls.

## Local date grammar

| Mode       | Accepted inputs                                                                                                                                                                           |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Forecast   | `today`, `tomorrow`, `day_after_tomorrow`, `this_weekend`, `next_weekend`, `monday` through `sunday`, `next_3_days`, `next_5_days`, `next_7_days`, `YYYY-MM-DD`, `YYYY-MM-DD..YYYY-MM-DD` |
| Historical | `yesterday`, `last_7_days`, `last_30_days`, `last_week`, `last_month`, `month_to_date`, `YYYY-MM-DD`, `YYYY-MM-DD..YYYY-MM-DD`                                                            |

A weekday includes today if it matches. Upcoming weekend means Saturday and Sunday, with this Sunday alone when invoked on Sunday. On Sunday, `next_weekend` means the upcoming Saturday and Sunday. Forecasts only cover local today through today plus six days, so a valid weekend expression can resolve beyond provider coverage. Hourly accepts one day. Its default starting hour on the current day is the local clock hour. A `fromHour` and `toHour` range includes both endpoints.

`last_week` is the previous Monday to Sunday. `last_month` is the previous calendar month. `month_to_date` ends on local yesterday. The first of a month has no completed days in that month. Historical ranges reuse the existing calendar validators and are limited to 366 days and local yesterday. `getLocalClock` reuses the two-decimal forecast cache and derives date, clock time, weekday, and offset from the IANA zone at the caller's instant. A cold coordinate lookup can warm that cache. Historical tools can use a known place timezone directly.

## Location resolution and untrusted data

Explicit coordinates are validated and rounded to four decimal places without geocoding. `here`, `my location`, `current location`, `near me`, and `me` refer to the selected location. For other text, the resolver performs one search for the name before the first comma. It matches region tokens across administrative names, country names, and ISO codes, ignoring case and accents. It falls back to the original list if a hint does not match.

A single original candidate wins first. If an administrative hint narrows several results to one, use that result. Otherwise try a unique match in the selected location's country, then in `AI_PREFERRED_COUNTRY_CODE`. The top result wins on population only if it has a positive population and at least five times that of every other match. Remaining ambiguity produces up to five candidates in provider order. The information-only resolver returns ambiguity as data. Weather tools return a clarification error with candidates.

Location display text, saved notes, and resolution notes that contain place text use `{ "text": "…", "untrusted": true }`. The sanitizer removes control and formatting characters, collapses whitespace, and truncates at 200 characters. It preserves the text's meaning so the orchestrator can fence it as data. Backend-generated weather summaries are deterministic.

## Result contract and limits

Successful tools return `{ ok: true, data, meta: { sources, … }, notes? }`. Failed tools return `{ ok: false, error: { code, message, retryable, candidates?, hint?, validRange? } }`. Weather metadata includes local calendar fields, provenance, freshness and units. Tool errors cover invalid arguments, clarification, location/record not found, date range, upstream unavailable, tool budget, timeout, output size, and internal errors.

The default is six attempts per request, ten seconds per tool, and 8,000 UTF-8 bytes per result. Each request must share a single budget object. Timeout and cancellation stop waiting and prevent later service stages. In-flight cache fills and database reads can finish under their own service deadlines because they may be shared. Optional fields and later rows may be omitted to fit the size cap, with a note. Hourly sampling recalculates the summary over the returned rows. The structured output-size error is returned even when the requested limit is too small for the error envelope itself.

## Adding a tool

1. Define strict, described inputs and an allow-listed name.
2. Use an existing service, the caller's context, and deterministic projection logic.
3. Set size bounds, handle nullable data, and wrap third-party text.
4. Test schema conversion, success and failure responses, and budget behavior.
5. Register the tool after reviewing its model-facing description.

Activity scoring, best-time windows, comparison, and travel recommendations are reserved for later deterministic tools.
