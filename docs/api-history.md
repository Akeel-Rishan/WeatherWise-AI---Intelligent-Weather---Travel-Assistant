# Saved weather history API

`/api/history` persists historical weather snapshots in PostgreSQL. It uses the
normal success and error envelopes and sends `Cache-Control: no-store`.
Saved records are shared across all users. Authentication, accounts and per-user
ownership are outside the MVP, so this API is intended for a trusted environment.

## Stored snapshot

| Column or group                                    | Storage                                                                                                                    |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Location name, admin1, country and notes           | User-provided metadata, cleaned and length-checked                                                                         |
| Latitude and longitude                             | Rounded to four decimals before the lookup and insert. The historical service rounds its upstream request to two decimals. |
| Start and end dates                                | PostgreSQL `DATE`, written as UTC midnight and read with `toISOString().slice(0, 10)`                                      |
| Unit                                               | Celsius or Fahrenheit, part of the unique location and date key                                                            |
| `weather_data` and `stats`                         | The historical service's daily array and full statistics in the requested unit                                             |
| Summary, timezone, provisional flag and fetch time | The corresponding historical response's summary, local timezone, provisional-day flag and `meta.fetchedAt`                 |
| Source                                             | `Open-Meteo`                                                                                                               |

Temperatures and their units are already normalized when written. The database
enforces uniqueness on rounded latitude, longitude, start date, end date and
unit, and requires the end date to be on or after the start date. Reads use
only PostgreSQL because the saved snapshot already contains the weather
readings. The list selects summary columns and checks the stored statistics.
Detail reads also check the daily array. Invalid JSON shapes return `stats: null`
or `daily: []`, as applicable, and `integrity: "degraded"`. A warning records
the affected field and record UUID.

## Endpoints

| Method and path                  | Success | Behavior                                                               |
| -------------------------------- | ------- | ---------------------------------------------------------------------- |
| `POST /api/history`              | 201     | Save a historical snapshot and return its detail and `Location` header |
| `GET /api/history`               | 200     | Return summaries and pagination                                        |
| `GET /api/history/{id}`          | 200     | Return one snapshot with daily readings and units                      |
| `PATCH /api/history/{id}`        | 200     | Update metadata or replace the weather snapshot                        |
| `DELETE /api/history/{id}`       | 200     | Return `{id, deleted: true}`                                           |
| `POST /api/history/{id}/refresh` | 200     | Fetch fresh weather for the same saved query and replace the snapshot  |

List options are `page` (1), `pageSize` (10, maximum 50), `q` (1–100 characters),
`unit`, `dateFrom`, `dateTo`, `sortBy` and `order`. Search is case-insensitive
across location name, admin1, country and notes. Prisma 7.10.1 sends `contains`
as a PostgreSQL pattern, so the repository escapes backslash, percent and
underscore before passing the parameter to Prisma. Date filters include
records whose range overlaps either or both bounds, with endpoints included.
Sort fields are `createdAt`, `updatedAt`, `locationName`, `startDate`, and
`endDate`. The default uses `createdAt DESC, id DESC`. A final UUID sort
stabilizes ties. An out-of-range page returns an empty array and the actual
totals. Count and page use a single repeatable-read transaction.
[Prisma ORM v7 filtering and sorting](https://www.prisma.io/docs/orm/v7/prisma-client/queries/filtering-and-sorting)

### Validation and changes

- Dates use real `YYYY-MM-DD` values, must be ordered, and must satisfy the
  Historical API's configured minimum, range length and location-local
  yesterday limit. All record IDs must be UUIDs. An absent record returns
  `404 NOT_FOUND`.
- A location requires a name of 1–120 characters, nullable admin1 and country
  of up to 120 characters, and numeric coordinates in bounds. Location fields
  are trimmed, controls removed and whitespace collapsed. Notes may be
  cleared with `null`. They are trimmed, controls are removed, and empty
  text becomes `null`. The limit is 500 characters after cleaning.
- Create and patch reject unknown keys. Patch requires at least one field,
  replaces the entire location block when supplied, and validates both
  dates after merging. Changes to rounded coordinates, either date or unit
  fetch a replacement snapshot. Name, admin1, country and notes alone only
  update metadata. An identical patch preserves `updatedAt`.
- A duplicate returns `409 CONFLICT` with `details.existingId`. The global
  `MAX_SAVED_RECORDS` cap defaults to 500. A cap conflict is checked before
  the upstream call and enforced again at insert to protect concurrent
  requests. Upstream calls occur before database writes. Failed fetches
  leave saved records unchanged. Refresh bypasses the cache; other writes
  may use a fresh cached response.
- The per-IP history limits default to 120 reads and 30 writes per minute.
  The buckets are separate and layered on the global API limit. Exceeding a
  limit returns `429 RATE_LIMITED`.

### Examples

```sh
base=http://localhost:4000/api/history

curl -i -X POST "$base" -H 'Content-Type: application/json' --data '{
  "location":{"name":"Colombo","admin1":"Western Province","country":"Sri Lanka",
              "latitude":6.9271,"longitude":79.8612},
  "startDate":"2026-12-01","endDate":"2026-12-10","unit":"celsius","notes":"PRD example"
}'

curl --get "$base" --data-urlencode 'q=%'
curl "$base?dateFrom=2026-12-05&dateTo=2026-12-06&page=1&pageSize=10"

id=f512bb89-1433-48fe-a87e-26142fdaf39e  # Use the returned id.
curl "$base/$id"
curl -X PATCH "$base/$id" -H 'Content-Type: application/json' --data '{"notes":null}'
curl -X POST "$base/$id/refresh"
curl -X DELETE "$base/$id"
```

Create returns this detail shape with ten complete daily objects for the
example range. Statistics and daily readings are abbreviated here.

```json
{
  "success": true,
  "data": {
    "id": "f512bb89-1433-48fe-a87e-26142fdaf39e",
    "location": {
      "name": "Colombo",
      "admin1": "Western Province",
      "country": "Sri Lanka",
      "latitude": 6.9271,
      "longitude": 79.8612,
      "timezone": "Asia/Colombo"
    },
    "startDate": "2026-12-01",
    "endDate": "2026-12-10",
    "days": 10,
    "unit": "celsius",
    "notes": "PRD example",
    "summary": "Colombo recorded warm afternoons and periods of rain.",
    "stats": { "coverage": { "daysRequested": 10, "daysWithData": 10, "daysMissing": 0 } },
    "daily": [{ "date": "2026-12-01", "temperatureMax": 33.4 }],
    "units": { "temperature": "°C" },
    "containsProvisionalData": false,
    "dataSource": "Open-Meteo",
    "fetchedAt": "2026-12-19T04:05:00.000Z",
    "createdAt": "2026-12-19T04:05:01.000Z",
    "updatedAt": "2026-12-19T04:05:01.000Z",
    "integrity": "ok"
  }
}
```

Repeating that create returns this conflict:

```json
{
  "success": false,
  "error": {
    "code": "CONFLICT",
    "message": "This location, date range and unit are already saved",
    "details": { "existingId": "f512bb89-1433-48fe-a87e-26142fdaf39e" }
  },
  "requestId": "example-request"
}
```

The full schemas and runnable examples are at `/api/docs` and `/api/docs.json`.
