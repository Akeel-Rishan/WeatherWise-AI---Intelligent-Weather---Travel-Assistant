# Historical weather API

`GET /api/weather/historical` returns one weather record per completed local calendar
day, range statistics and a deterministic text summary.

| Query parameter        | Description                                                                       |
| ---------------------- | --------------------------------------------------------------------------------- |
| `lat`, `lon`           | Required coordinates from −90 to 90 and −180 to 180, respectively.                |
| `startDate`, `endDate` | Required local dates in `YYYY-MM-DD`, both included.                              |
| `unit`                 | `celsius` (default) or `fahrenheit`. Wind, precipitation and snowfall are metric. |

| Validation rule                                                | Default bound                                                                        |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Dates must exist on the calendar                               | Whitespace, times and impossible dates are rejected.                                 |
| Start must be on or before end                                 | A one-day range is valid.                                                            |
| Start must be on or after the archive minimum                  | January 1, 1940                                                                      |
| Range is limited by inclusive day count                        | 366 days                                                                             |
| Obvious future dates are rejected before contacting a provider | End may be at most UTC today plus one day at this stage.                             |
| The end must be a completed day where the forecast applies     | The service checks the location’s yesterday using the forecast’s local current time. |

Invalid inputs return HTTP 400 with a `VALIDATION_ERROR` envelope and query field details.
The endpoint allows 30 requests per minute per IP by default, in addition to the global
limit. Cold provider failures return HTTP 502 or 504 with the standard error envelope.

## Sources and coverage

Dates through UTC today minus seven days are requested from Open-Meteo’s ERA5 archive.
ERA5 reanalysis is published with a delay. Dates after that cutoff come from the
forecast API’s past days and are marked `recent-model` and `provisional: true`.
When both sources are needed, the API requests them in parallel and joins by date.
If the boundary day has no archive weather and the recent response covers it, the
recent model supplies that day. A response spanning both sources reports the archive
grid point and elevation. Each record uses the location’s calendar.

A missing date still has a record with null weather fields. ERA5 can report sunrise,
sunset and daylight while weather is missing. These astronomical fields do not count
toward weather coverage. Statistics ignore missing measurements. The temperature mean
uses each reported daily mean or the midpoint of that day’s low and high when available.
Wettest-day and other ties go to the earliest date. Precipitation totals use daily
precipitation, including snow water equivalent, and the default rainy-day threshold is
1 mm. The average precipitation per day uses days with precipitation measurements.
Snowfall depth is in centimeters.

[Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api) ·
[Open-Meteo Forecast API](https://open-meteo.com/en/docs)

## Example

```bash
curl --get 'http://localhost:4000/api/weather/historical' \
  --data-urlencode 'lat=6.9271' --data-urlencode 'lon=79.8612' \
  --data-urlencode 'startDate=2026-12-01' --data-urlencode 'endDate=2026-12-10'
```

Selected fields from the Colombo response. Swagger includes a complete three-day example.

```json
{
  "success": true,
  "data": {
    "range": { "startDate": "2026-12-01", "endDate": "2026-12-10", "days": 10 },
    "unit": "celsius",
    "stats": {
      "coverage": { "daysRequested": 10, "daysWithData": 10, "daysMissing": 0 },
      "temperature": {
        "min": { "date": "2026-12-01", "value": 24 },
        "max": { "date": "2026-12-01", "value": 33.4 },
        "mean": 27.1
      },
      "precipitation": { "total": 46.9, "rainyDays": 8, "dryDays": 2 }
    },
    "meta": {
      "sources": ["Open-Meteo Historical Weather API (ERA5)"],
      "containsProvisionalData": false
    }
  }
}
```

## Cache and smoke test

The API keeps a metric bundle per coordinate cell and range in a per-process LRU.
The key is `wx:hist:{lat2}:{lon2}:{startDate}:{endDate}`. The bundle is shared across
temperature units. Freshness defaults to 30 days for archive-only ranges and one
hour when the recent model contributes. An upstream failure can reuse a bundle for a
further 30 days after fresh expiry, preserving its original `fetchedAt`. Entries
with no weather data and failed upstream responses are never cached. Concurrent
requests for the same key share the upstream work.

Responses use `Cache-Control: no-store` and report `X-Cache: MISS`, `HIT`, or `STALE`.
Start the API and run `npm run smoke:historical --prefix backend` to exercise the real
providers for Colombo and Auckland.

Weather data by Open-Meteo.com under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
WeatherWise normalizes the data and calculates statistics. The free API is for
non-commercial use and is subject to provider limits. [Open-Meteo terms](https://open-meteo.com/en/terms)
