# Location search API

Both endpoints are documented in [Swagger UI](http://localhost:4000/api/docs). Successful
responses use the standard envelope and `X-Cache` reports `MISS`, `HIT`, or `STALE`.
A cache hit has `cached: true`. Stale-if-error applies to submitted text searches and
returns the prior result with `stale: true`.

## Search

Use `GET /api/locations/search` with `q` (2–100 characters after normalization), `limit`
(1–10, default 5), and `language` (two letters, default `en`). Submit searches for cities,
postal codes, landmarks, or coordinates. Pass `autocomplete=true` for Open-Meteo-only
typeahead. Submitted text uses Nominatim only as fallback, and submitted coordinates use
the reverse lookup flow.

```sh
curl --get 'http://localhost:4000/api/locations/search' --data-urlencode 'q=London' --data-urlencode 'limit=2'
```

```json
{
  "success": true,
  "data": {
    "query": "London",
    "results": [
      {
        "id": "om:2643743",
        "name": "London",
        "admin1": "England",
        "admin2": "Greater London",
        "country": "United Kingdom",
        "countryCode": "GB",
        "latitude": 51.50853,
        "longitude": -0.12574,
        "timezone": "Europe/London",
        "elevation": 25,
        "population": 8961989,
        "displayName": "London, England, United Kingdom",
        "source": "open-meteo"
      },
      {
        "id": "om:6058560",
        "name": "London",
        "admin1": "Ontario",
        "admin2": "Middlesex County",
        "country": "Canada",
        "countryCode": "CA",
        "latitude": 42.98339,
        "longitude": -81.23304,
        "timezone": "America/Toronto",
        "elevation": 252,
        "population": 422324,
        "displayName": "London, Ontario, Canada",
        "source": "open-meteo"
      }
    ],
    "count": 2,
    "source": "open-meteo",
    "cached": false,
    "stale": false
  }
}
```

## Coordinate search

```sh
curl --get 'http://localhost:4000/api/locations/search' --data-urlencode 'q=6.9271,79.8612'
```

One possible response when the reverse provider is unavailable:

```json
{
  "success": true,
  "data": {
    "query": "6.9271,79.8612",
    "results": [
      {
        "id": "coord:6.9271,79.8612",
        "name": "Unnamed location",
        "admin1": null,
        "admin2": null,
        "country": null,
        "countryCode": null,
        "latitude": 6.9271,
        "longitude": 79.8612,
        "timezone": null,
        "elevation": null,
        "population": null,
        "displayName": "6.9271°N, 79.8612°E",
        "source": "coordinates"
      }
    ],
    "count": 1,
    "source": "coordinates",
    "cached": false,
    "stale": false
  }
}
```

## Empty search

```sh
curl --get 'http://localhost:4000/api/locations/search' --data-urlencode 'q=zzzzqqqxx'
```

```json
{
  "success": true,
  "data": {
    "query": "zzzzqqqxx",
    "results": [],
    "count": 0,
    "source": "none",
    "cached": false,
    "stale": false
  }
}
```

An invalid input returns `400 VALIDATION_ERROR`. The provider failure envelopes are
`502 UPSTREAM_ERROR` and `504 UPSTREAM_TIMEOUT`. Rate limits use `429 RATE_LIMITED`.

## Reverse geocoding

```sh
curl --get 'http://localhost:4000/api/locations/reverse' --data 'lat=7.2906' --data 'lon=80.6337'
```

```json
{
  "success": true,
  "data": {
    "location": {
      "id": "osm:node:2908772560",
      "name": "Kandy",
      "admin1": "Central Province",
      "admin2": "Kandy District",
      "country": "Sri Lanka",
      "countryCode": "LK",
      "latitude": 7.2931208,
      "longitude": 80.6350358,
      "timezone": null,
      "elevation": null,
      "population": null,
      "displayName": "Kandy, Central Province, Sri Lanka",
      "source": "nominatim"
    },
    "cached": false
  }
}
```

The provider receives coordinates rounded to four decimal places. An ocean lookup or
provider failure returns a coordinate-only location and HTTP 200. Nominatim-sourced
locations are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
Public Nominatim is for moderate, submitted use. The API serializes calls at one request
per second and shares its cache with the manual smoke script. [Usage policy](https://operations.osmfoundation.org/policies/nominatim/)

## Manual smoke test

Start the backend with a valid `backend/.env`, including `NOMINATIM_USER_AGENT`, then run
`npm run smoke:geocoding --prefix backend` from the repo root. The script targets the running
API and reaches the real providers for uncached requests. Run it on demand, with the public
service's usage policy in mind.
