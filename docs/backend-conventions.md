# WeatherWise AI backend conventions

## Modules and names

Keep each feature in `backend/src/modules/<feature>/`. Routes wire validation and register
OpenAPI operations, controllers translate HTTP inputs and outputs, services implement business
logic, and repositories or database modules handle data access. Controllers call services.
Services accept typed values and return typed data or throw `AppError`.

Use dotted names such as `health.routes.ts`, `health.controller.ts`, `health.service.ts`, and
`health.schemas.ts` for module files. Use kebab-case for new multiword file bases, camelCase
for values, and PascalCase for types and classes. Backend TypeScript uses Node ESM with
`.js` specifiers for relative imports. Mount module routers in `src/routes/index.ts` under
the shared `/api` prefix.

## Responses and errors

Use `sendSuccess(res, data)` for JSON success responses. Throw a typed `AppError`, such as
`AppError.notFound('The record was not found.')`, and let Express 5 forward it to
`errorHandler`. Responses include `X-Request-Id`. Error bodies echo that ID.

```json
{ "success": true, "data": { "status": "ok" } }
```

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request",
    "details": [{ "path": "filters.name", "message": "Name is required", "source": "body" }]
  },
  "requestId": "client-request-123"
}
```

| Status | Code                  | Use                                                     |
| ------ | --------------------- | ------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`    | A Zod schema rejected input                             |
| 400    | `BAD_REQUEST`         | Malformed JSON or another invalid request               |
| 404    | `NOT_FOUND`           | Unknown route or missing record, including Prisma P2025 |
| 409    | `CONFLICT`            | A state conflict, including Prisma P2002                |
| 413    | `PAYLOAD_TOO_LARGE`   | The JSON body exceeds 1 MB                              |
| 429    | `RATE_LIMITED`        | The request rate limit was exceeded                     |
| 500    | `DATABASE_ERROR`      | Another known Prisma error                              |
| 500    | `INTERNAL_ERROR`      | Unexpected server error                                 |
| 502    | `UPSTREAM_ERROR`      | An upstream service failed                              |
| 503    | `SERVICE_UNAVAILABLE` | The API or a dependency is unavailable                  |
| 504    | `UPSTREAM_TIMEOUT`    | An upstream service exceeded its timeout                |
| 422    | `AI_BLOCKED`          | The AI provider blocked the request                     |
| 429    | `AI_RATE_LIMITED`     | The AI provider reported a quota or rate limit          |
| 502    | `AI_BAD_RESPONSE`     | The AI provider returned an invalid response            |
| 503    | `AI_UNAVAILABLE`      | Gemini is unconfigured or temporarily unavailable       |
| 504    | `AI_TIMEOUT`          | The AI provider exceeded its deadline                   |

Use a short, actionable, public message. The error handler exposes stack frames in
development for unexpected errors. Production responses use a generic message.

## Request validation

Define Zod schemas in the module's `*.schemas.ts` file. Pass `body`, `query`, and `params`
schemas as needed. A controller reads parsed values from `res.locals.validated`. Express 5
exposes `req.query` as a getter.

```ts
const schema = { query: z.object({ limit: z.coerce.number().int().positive().default(10) }) };

const controller: ValidatedHandler<typeof schema> = (_req, res) => {
  const { limit } = res.locals.validated.query;
  sendSuccess(res, { limit });
};

router.get('/example', validate(schema), controller);
```

The validator reports dotted issue paths and identifies the rejected request source.
Use `z.infer<typeof schema>` or `z.output<typeof schema>` for derived types.

## OpenAPI registration

Register each HTTP operation in its module's routes file. Share the request schemas with
the validator and build response schemas with `successEnvelope(dataSchema)`. Use the
common error references where they apply. Express route parameters use `:id` and their
OpenAPI paths use `{id}`.

The liveness module follows this pattern.

```ts
healthRouter.get('/health', validate(healthValidation), liveness);

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/health',
  summary: 'Check API liveness',
  request: healthRequest,
  responses: {
    200: jsonResponse('The API is running.', livenessResponse),
    400: commonErrors[400],
    429: commonErrors[429],
    500: commonErrors[500],
  },
});
```

`healthRequest` includes the same query schema and the optional correlation header.
Check the generated operation at `/api/docs.json` and exercise it in `/api/docs`.

## Database changes

Update `backend/prisma/schema.prisma`, start the local database, and run
`npm run db:migrate -- --name describe_change` from the root. Review and commit the
generated SQL and schema together. Apply committed migrations in deployment with
`npm run db:deploy --prefix backend`. Run `npm run db:generate --prefix backend` to
regenerate the client after schema edits. The API build, development startup, and tests
also generate it automatically. Reserve `db:reset` for a disposable local database.

Prisma 7 uses `prisma7.config.ts` for CLI settings and `@prisma/adapter-pg` for runtime
connections. `DATABASE_URL` is the application connection. For a provider that separates
pooled traffic from migration traffic, `DIRECT_URL` selects the migration-safe connection.
Keep the provider's TLS settings. Prisma Studio uses the CLI connection.

In the history module, only the repository accesses Prisma. For date-only
columns, append `T00:00:00.000Z` before constructing a Date, and use
`toISOString().slice(0, 10)` on reads. The normal backend tests mock
external services and do not need PostgreSQL. Set `DATABASE_URL_TEST` to a
separate test database and run `npm run test:integration --prefix backend`
to deploy migrations and exercise real queries. The suite truncates the
test history table and refuses production and the configured application
database.

## Environment and logs

Validate new environment variables with Zod in `src/config/env.ts`, and give each a safe
example in `backend/.env.example`. Keep real credentials and local `.env` files out of Git.

Use the structured Pino logger and correlate requests by their request ID. Request IDs are
opaque identifiers. Use `warn` for 4xx and `error` for 5xx responses. Keep credentials,
authorization headers, request bodies, raw query strings, and precise user coordinates out
of logs. Development Prisma logs record query duration.

## Upstream clients & caching

Use `fetchJson(url, { schema })` from `src/lib/http-client.ts` in provider modules.
Supply the Zod response schema and handle provider-specific mapping there. The client caps
response bodies, times out each attempt, and retries once on a network error, 5xx, or 429.
When a provider requests a longer cooldown than the short retry window, return the upstream
error so it can back off.

Use `cache.getOrSet(key, ttlMs, loader, { staleIfError: true })` when stale data is
appropriate. It shares an in-flight loader for identical keys and reports `HIT`, `MISS`,
or `STALE`. Include request dimensions that affect provider results in cache keys. Pick TTLs
based on data freshness. Location matches are fresh for 24 hours by default, and empty
results expire after five minutes. Retain positive search results for up to seven additional
days for stale-if-error. Failed provider calls are never stored.

For public Nominatim, use the shared request queue for every HTTP attempt, identify the
application with a monitored contact, and cache repeated requests. Keep the public service
to moderate, submitted user searches and reverse lookups. Pass `autocomplete=true` for
Open-Meteo-only typeahead. When displaying Nominatim results, show
© OpenStreetMap contributors with the [copyright link](https://www.openstreetmap.org/copyright).
Run one API process for the public service or coordinate the limit and cache across processes.
Use a suitable alternate service for larger deployments. [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/)

## Deterministic weather helpers

Pure unit conversions, local-time arithmetic, derived values, and WMO code interpretation
live in `backend/src/modules/weather/lib/`. Keep provider field names in the adapter and
mapper. Future AI tools can call the typed weather services and reuse these helpers so the
API and tools report the same units, times, and condition labels.

`HistoricalWeatherResult` defines the historical payload for saved records. Future
persistence should store its `daily` array in `weatherData` and its `stats` in `stats`.
Reuse the historical statistics and summary helpers when recomputing an edited record.

## Testing conventions

Keep a unit test beside its implementation or under `backend/test/unit/`. Name HTTP integration tests `*.int.test.ts` and contract tests `*.contract.test.ts`. Write a named regression test for every bug fix. Use `test/helpers/app.ts` to start a real Express app with a loopback provider and keep DB writes under the `DATABASE_URL_TEST` guard. Tests run with the Gemini key unset and a dispatcher that blocks external fetches.

Use the injected clock or `test/helpers/clock.ts` with explicit dates. Use fixed fixtures for expected values and fast-check for properties across many inputs. Keep goldens compact enough for code review, refresh them with the explicit update flag, and check the diff. Review the generated OpenAPI snapshot alongside a route change. [Test strategy](testing/strategy.md)

## New module checklist

- [ ] Define Zod request and response schemas and derive types from them.
- [ ] Route validated requests through controllers and services before database access.
- [ ] Reuse the response envelope and map expected failures to an error code.
- [ ] Register the OpenAPI operation and verify it in Swagger UI.
- [ ] Add Supertest coverage for valid requests and expected errors with a mocked database.
- [ ] Run formatting, lint, tests, and build. Review any migration SQL before committing.
