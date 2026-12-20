# Activity scoring

[Destination comparison](destination-comparison.md) reuses the same per-day scoring function for every location. Its additional aggregation and ranking rules operate on the resulting day scores and eligible hours.

Rules version **1.0.0**. The source is `backend/src/modules/activities/activity-profiles.ts`. Edit profiles and shared thresholds there, run `npm run activity:matrix` from `backend/`, and run the activity tests before changing the rules version. The module validates weights, ranges, curves and trapezoids at startup.

## Profiles

Temperatures are metric feels-like values. Weights are rain, temperature, wind, UV, humidity and visibility, in that order. The temperature points are hard minimum, ideal minimum, ideal maximum and hard maximum.

| Activity      | Local hours | Daylight       | Duration | Temperature °C | Weights                 | Gust cap km/h |
| ------------- | ----------- | -------------- | -------: | -------------- | ----------------------- | ------------: |
| Cricket       | 06–19       | Required       |      3 h | 12/20/30/36    | .34/.22/.12/.10/.12/.10 |            60 |
| Football      | 06–22       | Preferred, −15 |      2 h | 8/15/26/33     | .32/.24/.12/.08/.14/.10 |            60 |
| Running       | 05–22       | Preferred, −15 |      1 h | 2/8/20/30      | .26/.30/.08/.08/.20/.08 |            60 |
| Cycling       | 05–21       | Preferred, −20 |      2 h | 5/12/25/33     | .28/.22/.22/.06/.08/.14 |            45 |
| Hiking        | 05–17       | Required       |      4 h | 4/10/24/31     | .32/.22/.08/.08/.10/.20 |            55 |
| Photography   | 05–19       | Required       |      2 h | 0/8/32/38      | .34/.10/.12/.00/.04/.40 |            60 |
| Outdoor event | 08–22       | No requirement |      4 h | 14/20/29/35    | .36/.22/.14/.08/.12/.08 |            55 |
| Sightseeing   | 07–18       | Required       |      3 h | 10/18/30/36    | .34/.24/.06/.10/.10/.16 |            60 |
| Picnic        | 09–18       | Required       |      3 h | 14/20/28/34    | .38/.22/.14/.10/.08/.08 |            55 |
| Beach visit   | 07–18       | Required       |      3 h | 20/26/32/37    | .36/.22/.10/.16/.08/.08 |            55 |

## Curves and eligibility

Curves interpolate linearly and clamp at the endpoints. Feels-like scores 100 across the ideal range, interpolating to zero at the hard limits.

| Factor                | Default (value, score)                          |
| --------------------- | ----------------------------------------------- |
| Rain chance %         | (0,100) (10,100) (30,75) (50,45) (70,15) (90,0) |
| Rain mm/hour          | (0,100) (0.1,95) (0.5,70) (1,45) (2.5,15) (5,0) |
| Wind km/h             | (0,100) (15,100) (25,75) (35,40) (50,10) (60,0) |
| UV index              | (0,100) (5,100) (7,70) (10,35) (12,15)          |
| Humidity %            | (0,100) (60,100) (75,75) (90,40) (100,25)       |
| Visibility km         | (0,0) (1,15) (3,45) (5,65) (10,100)             |
| Running rain chance % | (0,100) (20,100) (40,80) (60,68) (80,20) (95,0) |
| Running rain mm/hour  | (0,100) (0.5,90) (1,70) (2.5,35) (5,5) (8,0)    |
| Cycling wind km/h     | (0,100) (10,100) (20,70) (30,35) (40,10) (50,0) |
| Beach UV index        | (0,100) (3,100) (6,70) (8,45) (11,20)           |

The midpoint at :30 determines daylight from the forecast's local sunrise and sunset. The provider's hourly daylight flag covers missing times. Eligibility also uses the profile's hours and excludes elapsed local clock hours today. Eligible hours with missing feels-like temperature or both missing rain inputs have no score.

Use the lower rain subscore when both inputs exist. Divide the weighted sum by the present weights. UV is excluded from both applicable and present weights at night. Coverage is present weight divided by applicable weight, with high confidence at 90% and medium at 70%. Apply the preferred-daylight penalty before hard caps, then round to the nearest integer.

| Cap | Trigger                                                                       |
| --: | ----------------------------------------------------------------------------- |
|  15 | Thunderstorm                                                                  |
|  20 | Precipitation ≥5 mm/h, or ≥90% chance with ≥4 mm/h                            |
|  25 | Snow or freezing rain, feels-like ≥41°C or ≤−10°C, or visibility below 0.5 km |
|  30 | Gusts at or above the profile threshold                                       |

Thunderstorms, heavy rain and strong gusts trigger the official warnings reminder. Heavy rain as an advisory includes ≥85% chance with ≥2 mm/h. High UV, heat and low visibility are additional hazards. Suitability scores are planning estimates based on forecast data. They are not a safety guarantee.

## Windows and labels

The formula for a contiguous window of eligible scored hours is 70% average hourly score + 30% weakest hour. Keep up to three nonoverlapping windows by score, breaking ties by earlier start. Two-hour blocks use the same formula and start at the profile's first usual hour. The weakest hour determines window confidence. From local day offset 3 the API shows a forecast horizon note. From offset 4 the window confidence drops one level.

| Score   | Label           |
| ------- | --------------- |
| 75–100  | Highly suitable |
| 50–74   | Moderate        |
| 35–49   | Less suitable   |
| 0–34    | Unfavourable    |
| Missing | Not enough data |

## Worked Colombo cricket example

On 21 December 2026 at 08:00, the hourly forecast returned feels-like 28.3°C, 51% rain chance, 0.1 mm precipitation, 13.4 km/h wind, 33.8 km/h gusts, UV 1.5, 83% humidity and 16.6 km visibility. The rain score is the lower of 43.5 for chance and 95 for amount. Humidity interpolates to 56.33. Temperature, wind, UV and visibility score 100. All factors were present, and no cap applied.

```text
0.34 × 43.5 + 0.22 × 100 + 0.12 × 100 + 0.10 × 100
+ 0.12 × 56.3333 + 0.10 × 100 = 75.55 → 76
08:00–11:00: 0.7 × (76 + 77 + 76) / 3 + 0.3 × 76 = 76.2333 → 76
```

## Calibration matrix

| Activity    | perfect | hot_humid | light_rain | heavy_rain | thunderstorm | cold_windy | foggy | night_perfect |
| ----------- | ------- | --------- | ---------- | ---------- | ------------ | ---------- | ----- | ------------- |
| cricket     | 100     | 66        | 76         | 20         | 15           | 71         | 91    | —             |
| football    | 100     | 64        | 78         | 20         | 15           | 69         | 91    | 85            |
| running     | 85      | 55        | 77         | 20         | 15           | 95         | 78    | 69            |
| cycling     | 100     | 70        | 80         | 20         | 15           | 30         | 88    | 80            |
| hiking      | 97      | 68        | 74         | 20         | 15           | 30         | 79    | —             |
| photography | 100     | 88        | 76         | 20         | 15           | 93         | 65    | —             |
| event       | 100     | 67        | 75         | 20         | 15           | 30         | 93    | 100           |
| sightseeing | 100     | 65        | 76         | 20         | 15           | 72         | 86    | —             |
| picnic      | 100     | 68        | 73         | 20         | 15           | 30         | 93    | —             |
| beach       | 95      | 63        | 70         | 20         | 15           | 30         | 88    | —             |

The running rain chance control point at 60% was raised from 50 to 68 so running scores above cricket in the light-rain scenario. The additional heavy-rain cap covers the prescribed 90%/4 mm scenario. Night running starts at a lower renormalized baseline because the 100-point UV score is excluded. The 15-point penalty is applied to that nighttime baseline, giving 69 versus 85 during the day.

## Travel Planner casual profile

The [Travel Planner](travel-planner.md) reuses hourly factor scores, daylight, eligible windows and hazard checks. Its internal casual profile scores outdoor time when there is no complete planned activity window. The Activity catalog is unchanged.
