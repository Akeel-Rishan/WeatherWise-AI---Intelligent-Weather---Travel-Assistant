# Activities API

The Smart Activity Planner uses the same cached seven-day forecast bundle as the weather API. Scores and hazards use metric inputs. Changing `unit` changes temperature output only. See [the scoring model](activity-scoring.md).

## GET /api/activities

Returns `rulesVersion` and `activities` with the ID, label, icon key, description, usual local hours, daylight policy and default duration for each activity. Successful responses are publicly cacheable for one hour.

## GET /api/activities/plan

```text
/api/activities/plan?lat=6.9271&lon=79.8612&activity=cricket
/api/activities/plan?lat=6.9271&lon=79.8612&activity=cricket&durationHours=2&unit=fahrenheit&outlook=false
```

| Parameter       | Accepted value                                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------------------------- |
| `lat`, `lon`    | Required. Latitude from −90 to 90, longitude from −180 to 180                                                        |
| `activity`      | Required. Catalog ID                                                                                                 |
| `date`          | Optional YYYY-MM-DD. Defaults to today in the requested location. The forecast includes today and six following days |
| `durationHours` | Optional integer 1–6. Defaults to the activity profile                                                               |
| `unit`          | `celsius` (default) or `fahrenheit`                                                                                  |
| `outlook`       | `true` (default) or `false`. False omits the outlook field                                                           |

The success envelope provides the location and local date, summary and best window, ranked windows, aligned two-hour blocks, individual hours, optional outlook, rule metadata, observed coverage and forecast provenance. The recommendation includes factor-based reasons, hazard flags, and the official warning reminder where applicable. Missing scores are JSON null. Plan responses use `Cache-Control: no-store`. Saved forecast fallback is indicated by `meta.stale`.

Invalid inputs return `400 VALIDATION_ERROR`. An out-of-range date includes the location's first and last valid forecast dates. Activity routes share a per-IP limit of 60 requests per minute by default (`ACTIVITY_RATE_LIMIT_MAX`). A rate-limited request returns the standard `429 RATE_LIMITED` envelope. Weather provider timeouts and failures keep the existing `504` and `502` envelopes.

The catalog and plan schemas are available at `/api/docs.json`. The assistant tools call the same service for a single day or a range of up to seven days.
