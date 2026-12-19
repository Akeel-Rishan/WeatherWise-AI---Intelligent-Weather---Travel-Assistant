# Weather export API

Successful requests return the file body as an attachment. Responses declare the content length and MIME type, use Cache-Control: no-store and X-Content-Type-Options: nosniff. Errors use the normal JSON envelope for both formats. The backend exposes Content-Disposition, X-Request-Id, and Retry-After to the configured frontend origin. The browser prefers the UTF-8 filename* parameter.

## Endpoints

| Route                              | Parameters                                                                         | Result                                                                 |
| ---------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| GET /api/history/:id/export        | format, optional layout                                                            | Saved daily readings, summary, statistics and notes                    |
| GET /api/history/export            | format, optional q, unit, dateFrom, dateTo, sortBy, order                          | All matching summaries in the history sort order                       |
| GET /api/weather/historical/export | lat, lon, startDate, endDate, unit, format, optional layout, name, admin1, country | Explorer data with the same date validation and cache as the JSON view |

The required format is csv or json. CSV defaults to layout=data and also accepts layout=report. JSON ignores the layout. Explorer display labels are trimmed, stripped of control characters and limited to 120 characters per label. The place name defaults to the requested coordinates. Explorer files retain weather grid coordinates and available timezone and elevation metadata. Saved reports use the stored coordinates and timezone. Their unpersisted timezone abbreviation, offset and elevation are null.

List filtering uses inclusive date overlap, literal case-insensitive search, and the list API's stable sort. Page and page size do not limit an export. MAX_EXPORT_RECORDS defaults to 500. Above the cap, the server returns 400 VALIDATION_ERROR with the total. Zero matches returns 404 NOT_FOUND. EXPORT_RATE_LIMIT_MAX defaults to 20 per IP per minute across the three routes, in addition to the global rate limit. A blocked request returns 429 RATE_LIMITED.

Saved exports read only the database and work during provider outages. A single saved export with unreadable daily data or statistics returns 409 CONFLICT and asks for a refresh. A list export includes degraded records with empty statistics and integrity=degraded. Explorer exports reuse the historical cache and its stale fallback, or propagate the provider error when no cached data can be used.

## Daily CSV column dictionary

One row per day. Location columns repeat on every row. The temperature suffix {u} is c or f from the report's unit.

```text
location_name,admin1,country,latitude,longitude,timezone,date,weekday,condition,temperature_max_{u},temperature_min_{u},temperature_mean_{u},feels_like_max_{u},feels_like_min_{u},precipitation_sum_mm,rain_sum_mm,snowfall_sum_cm,precipitation_hours,wind_speed_max_kmh,wind_gusts_max_kmh,sunrise,sunset,daylight_hours,data_origin,provisional,data_source
```

Coordinates are decimal degrees. Condition is the readable label. Dates and sunrise and sunset are local strings. Rain and precipitation use mm, snowfall uses cm, wind uses km/h. Null measurements produce empty cells. data_origin is archive or recent-model. provisional is true or false. data_source identifies the provider feed for that row.

## Report CSV dictionary

The preamble is a two-column key/value report, followed by a blank row and the exact same daily table. Use report for reading and data for pandas, Excel pivots, or other tabular imports.

| Section    | Keys in order                                                                                                                                           |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Context    | Report, Generated, Location, Coordinates, Timezone, Date range, Days, Unit, Data sources and attribution                                                |
| Statistics | Minimum temperature, Maximum temperature, Average temperature, Total precipitation, Rainy days, Wettest day, Days with data / missing, Preliminary days |
| Narrative  | Summary, AI summary, Notes (saved records only)                                                                                                         |

Generated is UTC ISO 8601. Minimum, maximum and wettest day include the measurement and date. Rainy days includes the stored threshold in mm. AI summary is empty.

## Saved-list CSV column dictionary

One row per saved record. Temperature column names are neutral because a file may mix Celsius and Fahrenheit. Read the unit column for each row. The three timestamps are UTC ISO 8601.

```text
record_id,location_name,admin1,country,latitude,longitude,timezone,start_date,end_date,days,unit,temperature_min,temperature_min_date,temperature_max,temperature_max_date,temperature_mean,precipitation_total_mm,rainy_days,days_with_data,days_missing,provisional_days,contains_provisional_data,summary,notes,data_source,fetched_at,created_at,updated_at,integrity
```

## JSON schema

JSON is UTF-8 with two-space indentation and a final newline. The file has no BOM. OpenAPI exposes WeatherExportReport and SavedWeatherExportList. Version 1 of a daily report contains these keys in order.

```text
schemaVersion, generatedAt, generator, source, location, range, unit, units,
summary, aiSummary, stats, daily, record
```

source contains provider names, attribution, fetched timestamp and a preliminary-data flag. daily contains full readings and condition objects. stats contains all historical statistics. aiSummary is reserved as null. record is null for the Explorer or contains id, notes, createdAt, updatedAt and fetchedAt. Missing values are null.

The list wrapper contains schemaVersion, generatedAt, generator, filters, count and records. Each entry uses the same report structure without daily and adds integrity.

## Filenames and CSV safety

- Daily names follow weatherwise_{place}_{start}_{end}_{c|f}.{csv|json}. The report adds _report before .csv. The place is a lowercase ASCII slug, with accent marks removed, capped at 40 characters. Labels with no ASCII letters or digits use location.
- List names follow weatherwise_history_{UTC-date}_{count}-records.{csv|json}. Attachments include ASCII filename and UTF-8 filename* parameters. [RFC 6266](https://www.rfc-editor.org/rfc/rfc6266)
- CSV uses a UTF-8 BOM and CRLF row endings. Commas, quotes, embedded line breaks and edge spaces are quoted. Embedded quotes are doubled and embedded CRLF becomes LF. Numbers retain their sign and precision with a period as the decimal separator. [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180)
- Formula-like strings get a leading apostrophe, which can be visible. Negative numbers remain numeric. The encoder checks the cleaned text for leading whitespace and formula-like Unicode variants. Spreadsheet apps may change how they retain escapes if you save and reopen the file. [OWASP CSV Injection](https://community.owasp.org/attacks/CSV_Injection)

Run the comparison using Python's CSV parser. It compares daily readings, report statistics and JSON against the live saved record, and optionally retains sample files and headers.

```shell
python backend/scripts/verify-export.py RECORD_UUID --base-url http://localhost:4000 --output ./export-check
```

For a future PDF format, add a renderer for the same report input, register its MIME type and filename extension, and add the menu entry when its endpoint is available.
