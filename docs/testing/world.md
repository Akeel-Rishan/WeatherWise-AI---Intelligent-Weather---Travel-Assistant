# WeatherWise test world

The same raw fixture generator drives browser and AI evaluation requests. The fixed reference instant is 2026-12-19 03:00 UTC. Colombo is Saturday 08:30, Auckland Saturday 16:00, Los Angeles Friday 19:00 and Kathmandu Saturday 08:45. Forecasts cover seven local days. Historical responses cycle values through the committed December capture while assigning the requested local dates.

| Fixture                    | Daily low/high °C | Afternoon rain peak | Other facts                                       |
| -------------------------- | ----------------- | ------------------: | ------------------------------------------------- |
| Colombo                    | 24 / 31           |                 65% | 76% humidity, 12 km/h wind, partly cloudy morning |
| Kandy                      | 20 / 28           |                 80% | Rain increases in the afternoon                   |
| Ella                       | 16 / 25           |                 70% | 10% before 11 AM                                  |
| Nuwara Eliya               | 12 / 19           |                 85% | Elevation 1,868 m                                 |
| Galle                      | 25 / 32           |                 35% | 22 km/h coastal wind                              |
| Sigiriya                   | 22 / 32           |                 25% | Landmark fallback for Sigiriya Rock               |
| London, England            | 4 / 10            |                 40% | Europe/London                                     |
| London, Ontario            | −3 / 3            |                 35% | America/Toronto                                   |
| London, Kentucky           | 1 / 11            |                 20% | America/New_York                                  |
| Springfield, Illinois      | −4 / 3            |                 35% | America/Chicago                                   |
| Springfield, Missouri      | 1 / 9             |                 45% | America/Chicago                                   |
| Springfield, Massachusetts | −2 / 5            |                 30% | America/New_York                                  |
| Pointe-à-Pitre             | 24 / 30           |                 30% | Accent-preserving geocoder entry                  |
| Auckland                   | 16 / 25           |                 45% | UTC+13                                            |
| Los Angeles                | 11 / 24           |                 12% | UTC−08                                            |
| Kathmandu                  | 4 / 18            |                 15% | UTC+05:45                                         |
| Stormville                 | 24 / 29           |                100% | Thunderstorm, gusts up to 56 km/h                 |
| Foggyton                   | 15 / 20           |                 25% | Visibility 750 m                                  |
| Nulldata                   | 24 / 29           |                   — | Hourly probability, visibility and UV nulls       |
| Slowville                  | 24 / 29           |                 35% | Default forecast delay 2.5 seconds                |
| Flakyville                 | 24 / 29           |                 35% | Two initial 503 responses                         |
| Downtown                   | 23 / 30           |                 40% | Default forecast 503                              |
| Welsh long-name fixture    | 3 / 10            |                 55% | Long display label and region metadata            |

At port 4111, the control service accepts `POST /control/scenario` with a fixture key or coordinates and a behavior object. It can delay, hang, return an error status, return malformed JSON, return the provider error body or serve a sequence. For forecasts, `nullArrays` replaces the hourly precipitation probability, UV and visibility columns with nulls, and `truncateArrays` shortens the temperature column to one reading while leaving the time column intact. `GET /control/requests` lists path, query and elapsed timestamp. `POST /control/reset` clears overrides and restores defaults. The providers and tile endpoint listen on port 4110. These processes bind to loopback.
