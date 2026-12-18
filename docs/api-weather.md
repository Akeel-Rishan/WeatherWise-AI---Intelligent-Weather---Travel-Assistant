# Weather API

WeatherWise fetches one seven-day metric forecast from Open-Meteo and normalizes it for
the dashboard and other consumers. All endpoints use the standard API envelope. Use
[Swagger UI](http://localhost:4000/api/docs) for complete schemas and examples.

## Endpoints

Every route requires numeric `lat` (−90 to 90) and `lon` (−180 to 180). The optional
`unit` is `celsius` (default) or `fahrenheit`.

| GET path                | Additional query parameters                       | Response data                                                           |
| ----------------------- | ------------------------------------------------- | ----------------------------------------------------------------------- |
| `/api/weather/overview` | `days` 1–7 (default 5), `hours` 1–48 (default 24) | Location, current weather, upcoming hours, daily forecast, metadata     |
| `/api/weather/current`  | —                                                 | Location, current weather, metadata                                     |
| `/api/weather/hourly`   | `hours` 1–48 (default 24), optional `date`        | Location, the requested local date or `null`, hourly forecast, metadata |
| `/api/weather/forecast` | `days` 1–7 (default 5)                            | Location, daily forecast, metadata                                      |

```sh
curl 'http://localhost:4000/api/weather/overview?lat=6.9271&lon=79.8612'
curl 'http://localhost:4000/api/weather/current?lat=6.9271&lon=79.8612&unit=fahrenheit'
curl 'http://localhost:4000/api/weather/hourly?lat=6.9271&lon=79.8612&date=2026-12-20'
curl 'http://localhost:4000/api/weather/forecast?lat=6.9271&lon=79.8612&days=3'
```

Replace the hourly example date with a date in the location's current forecast window.
Invalid coordinates, unit, ranges, and calendar dates return `400 VALIDATION_ERROR`.
An hourly date outside the forecast window includes the valid local dates in the message.
Rate limits return `429 RATE_LIMITED`. A failed upstream without an eligible stale entry
returns `502 UPSTREAM_ERROR` or `504 UPSTREAM_TIMEOUT`.

## Trimmed overview example

```json
{
  "success": true,
  "data": {
    "location": {
      "latitude": 6.924429,
      "longitude": 79.90725,
      "requestedLatitude": 6.9271,
      "requestedLongitude": 79.8612,
      "elevation": 9,
      "timezone": "Asia/Colombo",
      "timezoneAbbreviation": "GMT+5:30",
      "utcOffsetSeconds": 19800
    },
    "current": {
      "observedAt": "2026-12-19T01:45",
      "observedAtUtc": "2026-12-18T20:15:00.000Z",
      "temperature": 25.6,
      "humidity": 86,
      "precipitationProbability": 0,
      "visibilityKm": 15.8,
      "condition": { "code": 3, "label": "Overcast", "icon": "cloudy" }
    },
    "hourly": [{ "time": "2026-12-19T01:00", "temperature": 25.6 }],
    "daily": [
      {
        "date": "2026-12-19",
        "weekday": "Sat",
        "isToday": true,
        "temperatureMax": 29.2,
        "temperatureMin": 25
      }
    ],
    "meta": {
      "source": "Open-Meteo",
      "attribution": "Weather data by Open-Meteo.com (CC BY 4.0)",
      "fetchedAt": "2026-12-18T20:19:00.000Z",
      "cached": false,
      "stale": false,
      "units": {
        "temperature": "°C",
        "wind": "km/h",
        "precipitation": "mm",
        "pressure": "hPa",
        "visibility": "km"
      }
    }
  }
}
```

Temperatures are rounded to one decimal. Fahrenheit is computed from the normalized
Celsius values. Other units stay metric. Missing values are `null` and missing condition
codes give the `unknown` icon key.

## Timezone and forecast windows

The provider's local timestamps have no offset. Keep them as local wall times for
presentation. `observedAtUtc` uses the provider's `utcOffsetSeconds` for this response.
`isToday` compares each daily date to the provider's current local date. Upcoming hours
start at the current local hour, with a fallback to the next available slot.

With `date`, the hourly endpoint returns all available slots on that local day
(normally 24). The `hours` parameter applies to the upcoming-hours view. The server does
not fabricate missing values or rows. If present provider arrays differ in length,
the API uses the shortest and logs a warning.

## Cache and resilience

The per-process cache key is `wx:forecast:{lat2}:{lon2}`. The API sends the coordinates
rounded to two decimal places upstream. Each response retains the caller's requested
coordinates rounded to four decimal places alongside the provider's grid coordinates.
The four endpoints share the same metric bundle, so switching units or changing the
requested number of hours or days does not trigger another upstream call.

The default fresh TTL is ten minutes. Once it expires, an upstream failure can serve
the cached bundle for up to six additional hours. Stale responses preserve the original
`fetchedAt`. Upstream failures are never stored. A process restart starts a new cache.
The client-facing response uses `Cache-Control: no-store` and reports `X-Cache: MISS`,
`HIT`, or `STALE`.

## WMO conditions

| Code          | Label                         | Icon key                                    |
| ------------- | ----------------------------- | ------------------------------------------- |
| 0             | Clear                         | `clear-day` / `clear-night`                 |
| 1             | Mainly clear                  | `partly-cloudy-day` / `partly-cloudy-night` |
| 2             | Partly cloudy                 | `partly-cloudy-day` / `partly-cloudy-night` |
| 3             | Overcast                      | `cloudy`                                    |
| 45            | Fog                           | `fog`                                       |
| 48            | Rime fog                      | `fog`                                       |
| 51            | Light drizzle                 | `drizzle`                                   |
| 53            | Moderate drizzle              | `drizzle`                                   |
| 55            | Dense drizzle                 | `drizzle`                                   |
| 56            | Light freezing drizzle        | `freezing-rain`                             |
| 57            | Dense freezing drizzle        | `freezing-rain`                             |
| 61            | Light rain                    | `rain`                                      |
| 63            | Moderate rain                 | `rain`                                      |
| 65            | Heavy rain                    | `heavy-rain`                                |
| 66            | Light freezing rain           | `freezing-rain`                             |
| 67            | Heavy freezing rain           | `freezing-rain`                             |
| 71            | Light snowfall                | `snow`                                      |
| 73            | Moderate snowfall             | `snow`                                      |
| 75            | Heavy snowfall                | `heavy-snow`                                |
| 77            | Snow grains                   | `snow`                                      |
| 80            | Light rain showers            | `rain`                                      |
| 81            | Moderate rain showers         | `rain`                                      |
| 82            | Violent rain showers          | `heavy-rain`                                |
| 85            | Light snow showers            | `snow`                                      |
| 86            | Heavy snow showers            | `heavy-snow`                                |
| 95            | Thunderstorm                  | `thunderstorm`                              |
| 96            | Thunderstorm with slight hail | `thunderstorm-hail`                         |
| 99            | Thunderstorm with heavy hail  | `thunderstorm-hail`                         |
| Other or null | Unknown                       | `unknown`                                   |

[Open-Meteo forecast variables and WMO reference](https://open-meteo.com/en/docs)

## Attribution and manual smoke test

Weather data by [Open-Meteo.com](https://open-meteo.com/) under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). WeatherWise normalizes and
rounds the source data. The free endpoint is for non-commercial use and has usage limits,
including fewer than 10,000 calls per day. Shared caching and request coalescing reduce
upstream traffic. [Open-Meteo terms](https://open-meteo.com/en/terms)

Start the API with `npm run dev --prefix backend`. Run `npm run smoke:weather --prefix backend`
to inspect five real forecast requests through the local API. Run it on demand.
