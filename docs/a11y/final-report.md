# Accessibility audit

Axe results count affected nodes per rendered case. A shared component can account for multiple findings across the matrix.

- Application http://localhost:3000
- Recorded cases 134 (118 reached their ready selector)
- Development playground skipped
- Temporary saved history detail skipped
- Incomplete axe nodes requiring review 1403

| Impact | Baseline | This run |
| --- | ---: | ---: |
| critical | 0 | 0 |
| serious | 16 | 0 |
| moderate | 34 | 0 |
| minor | 0 | 0 |
| unknown | 0 | 0 |

## Findings by rule

| Rule | Baseline | This run |
| --- | ---: | ---: |
| heading-order | 12 | 0 |
| region | 10 | 0 |
| aria-prohibited-attr | 10 | 0 |
| aria-hidden-focus | 6 | 0 |
| landmark-one-main | 6 | 0 |
| page-has-heading-one | 6 | 0 |

## Route, state, theme and width

| Route | State | Theme | Width | Baseline axe | This run axe | Ready | Incomplete | Focus stops | Focus flags | 320 px reflow |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | --- |
| 404 | loaded | dark | 1024 | 0 | 0 | Yes | 0 | 1 | 2 | Pass |
| 404 | loaded | dark | 1280 | 0 | 0 | Yes | 0 | 1 | 2 | Pass |
| 404 | loaded | dark | 1920 | 0 | 0 | Yes | 0 | 1 | 2 | Pass |
| 404 | loaded | dark | 320 | 0 | 0 | Yes | 0 | 1 | 2 | Pass |
| 404 | loaded | dark | 375 | 0 | 0 | Yes | 0 | 1 | 2 | Pass |
| 404 | loaded | dark | 768 | 0 | 0 | Yes | 0 | 1 | 2 | Pass |
| 404 | loaded | light | 1024 | 0 | 0 | Yes | 0 | 1 | 2 | Pass |
| 404 | loaded | light | 1280 | 0 | 0 | Yes | 0 | 1 | 2 | Pass |
| 404 | loaded | light | 1920 | 0 | 0 | Yes | 0 | 1 | 2 | Pass |
| 404 | loaded | light | 320 | 0 | 0 | Yes | 0 | 1 | 2 | Pass |
| 404 | loaded | light | 375 | 0 | 0 | Yes | 0 | 1 | 2 | Pass |
| 404 | loaded | light | 768 | 0 | 0 | Yes | 0 | 1 | 2 | Pass |
| about | loaded | dark | 1024 | 0 | 0 | Yes | 61 | 79 | 0 | Pass |
| about | loaded | dark | 1280 | 0 | 0 | Yes | 60 | 79 | 0 | Pass |
| about | loaded | dark | 1920 | 0 | 0 | Yes | 60 | 79 | 0 | Pass |
| about | loaded | dark | 320 | 0 | 0 | Yes | 49 | 62 | 0 | Pass |
| about | loaded | dark | 375 | 0 | 0 | Yes | 49 | 62 | 0 | Pass |
| about | loaded | dark | 768 | 0 | 0 | Yes | 50 | 64 | 0 | Pass |
| about | loaded | light | 1024 | 0 | 0 | Yes | 59 | 79 | 0 | Pass |
| about | loaded | light | 1280 | 0 | 0 | Yes | 58 | 79 | 0 | Pass |
| about | loaded | light | 1920 | 0 | 0 | Yes | 58 | 79 | 0 | Pass |
| about | loaded | light | 320 | 0 | 0 | Yes | 47 | 62 | 0 | Pass |
| about | loaded | light | 375 | 0 | 0 | Yes | 47 | 62 | 0 | Pass |
| about | loaded | light | 768 | 0 | 0 | Yes | 48 | 64 | 0 | Pass |
| assistant | loaded | dark | 1024 | 1 | 0 | Yes | 12 | 30 | 1 | Pass |
| assistant | loaded | dark | 1280 | 1 | 0 | Yes | 12 | 30 | 1 | Pass |
| assistant | loaded | dark | 1920 | 1 | 0 | Yes | 12 | 30 | 1 | Pass |
| assistant | loaded | dark | 320 | 1 | 0 | Yes | 8 | 22 | 1 | Pass |
| assistant | loaded | dark | 375 | 1 | 0 | Yes | 8 | 22 | 1 | Pass |
| assistant | loaded | dark | 768 | 1 | 0 | Yes | 11 | 24 | 1 | Pass |
| assistant | loaded | light | 1024 | 1 | 0 | Yes | 10 | 30 | 1 | Pass |
| assistant | loaded | light | 1280 | 1 | 0 | Yes | 10 | 30 | 1 | Pass |
| assistant | loaded | light | 1920 | 1 | 0 | Yes | 10 | 30 | 1 | Pass |
| assistant | loaded | light | 320 | 1 | 0 | Yes | 7 | 20 | 1 | Pass |
| assistant | loaded | light | 375 | 1 | 0 | Yes | 7 | 22 | 1 | Pass |
| assistant | loaded | light | 768 | 1 | 0 | Yes | 9 | 24 | 1 | Pass |
| compare | loaded | dark | 1024 | 0 | 0 | Yes | 8 | 31 | 0 | Pass |
| compare | loaded | dark | 1280 | 0 | 0 | Yes | 8 | 31 | 0 | Pass |
| compare | loaded | dark | 1920 | 0 | 0 | Yes | 8 | 31 | 0 | Pass |
| compare | loaded | dark | 320 | 0 | 0 | Yes | 7 | 23 | 0 | Pass |
| compare | loaded | dark | 375 | 0 | 0 | Yes | 7 | 23 | 0 | Pass |
| compare | loaded | dark | 768 | 0 | 0 | Yes | 8 | 25 | 0 | Pass |
| compare | loaded | light | 1024 | 0 | 0 | Yes | 8 | 34 | 0 | Pass |
| compare | loaded | light | 1280 | 0 | 0 | Yes | 8 | 31 | 0 | Pass |
| compare | loaded | light | 1920 | 0 | 0 | Yes | 8 | 31 | 0 | Pass |
| compare | loaded | light | 320 | 0 | 0 | Yes | 7 | 26 | 0 | Pass |
| compare | loaded | light | 375 | 0 | 0 | Yes | 7 | 26 | 0 | Pass |
| compare | loaded | light | 768 | 0 | 0 | Yes | 8 | 28 | 0 | Pass |
| dashboard | loaded | dark | 1024 | 0 | 0 | No | 6 | 17 | 0 | Pass |
| dashboard | search | dark | 1280 | 0 | 0 | No | 0 | — | — | — |
| dashboard | settings | dark | 1280 | 6 | 0 | Yes | 6 | — | — | — |
| dashboard | shortcuts | dark | 1280 | 0 | 0 | Yes | 14 | — | — | — |
| dashboard | theme | dark | 1280 | 4 | 0 | Yes | 6 | — | — | — |
| dashboard | loaded | dark | 1280 | 0 | 0 | No | 6 | 19 | 0 | Pass |
| dashboard | loaded | dark | 1920 | 0 | 0 | No | 6 | 17 | 0 | Pass |
| dashboard | loaded | dark | 320 | 0 | 0 | No | 5 | 11 | 0 | Pass |
| dashboard | search | dark | 375 | 0 | 0 | No | 0 | — | — | — |
| dashboard | settings | dark | 375 | 4 | 0 | Yes | 5 | — | — | — |
| dashboard | shortcuts | dark | 375 | 0 | 0 | Yes | 5 | — | — | — |
| dashboard | loaded | dark | 375 | 0 | 0 | No | 5 | 11 | 0 | Pass |
| dashboard | loaded | dark | 768 | 0 | 0 | No | 6 | 13 | 0 | Pass |
| dashboard | loaded | light | 1024 | 0 | 0 | No | 6 | 20 | 0 | Pass |
| dashboard | search | light | 1280 | 0 | 0 | No | 0 | — | — | — |
| dashboard | settings | light | 1280 | 6 | 0 | Yes | 6 | — | — | — |
| dashboard | shortcuts | light | 1280 | 0 | 0 | Yes | 14 | — | — | — |
| dashboard | theme | light | 1280 | 4 | 0 | Yes | 6 | — | — | — |
| dashboard | loaded | light | 1280 | 0 | 0 | No | 6 | 19 | 0 | Pass |
| dashboard | loaded | light | 1920 | 0 | 0 | No | 6 | 19 | 0 | Pass |
| dashboard | loaded | light | 320 | 0 | 0 | No | 5 | 12 | 0 | Pass |
| dashboard | search | light | 375 | 0 | 0 | No | 0 | — | — | — |
| dashboard | settings | light | 375 | 4 | 0 | Yes | 7 | — | — | — |
| dashboard | shortcuts | light | 375 | 0 | 0 | Yes | 6 | — | — | — |
| dashboard | loaded | light | 375 | 0 | 0 | No | 5 | 12 | 0 | Pass |
| dashboard | loaded | light | 768 | 0 | 0 | No | 6 | 14 | 0 | Pass |
| history | loaded | dark | 1024 | 0 | 0 | Yes | 7 | 23 | 1 | Pass |
| history | loaded | dark | 1280 | 0 | 0 | Yes | 7 | 23 | 1 | Pass |
| history | loaded | dark | 1920 | 0 | 0 | Yes | 7 | 23 | 1 | Pass |
| history | loaded | dark | 320 | 0 | 0 | Yes | 6 | 15 | 1 | Pass |
| history | loaded | dark | 375 | 0 | 0 | Yes | 6 | 15 | 1 | Pass |
| history | loaded | dark | 768 | 0 | 0 | Yes | 7 | 17 | 1 | Pass |
| history | loaded | light | 1024 | 0 | 0 | Yes | 7 | 23 | 1 | Pass |
| history | loaded | light | 1280 | 0 | 0 | Yes | 7 | 23 | 1 | Pass |
| history | loaded | light | 1920 | 0 | 0 | Yes | 7 | 21 | 1 | Pass |
| history | loaded | light | 320 | 0 | 0 | Yes | 6 | 15 | 1 | Pass |
| history | loaded | light | 375 | 0 | 0 | Yes | 6 | 15 | 1 | Pass |
| history | loaded | light | 768 | 0 | 0 | Yes | 7 | 17 | 1 | Pass |
| map | loaded | dark | 1024 | 0 | 0 | Yes | 5 | 30 | 0 | Pass |
| map | loaded | dark | 1280 | 0 | 0 | Yes | 5 | 30 | 0 | Pass |
| map | loaded | dark | 1920 | 0 | 0 | Yes | 5 | 30 | 0 | Pass |
| map | loaded | dark | 320 | 0 | 0 | Yes | 6 | 22 | 0 | Pass |
| map | loaded | dark | 375 | 0 | 0 | Yes | 5 | 22 | 0 | Pass |
| map | loaded | dark | 768 | 0 | 0 | Yes | 5 | 24 | 0 | Pass |
| map | loaded | light | 1024 | 1 | 0 | Yes | 5 | 30 | 0 | Pass |
| map | loaded | light | 1280 | 1 | 0 | Yes | 5 | 30 | 0 | Pass |
| map | loaded | light | 1920 | 0 | 0 | Yes | 5 | 30 | 0 | Pass |
| map | loaded | light | 320 | 1 | 0 | Yes | 6 | 23 | 0 | Pass |
| map | loaded | light | 375 | 1 | 0 | Yes | 5 | 23 | 0 | Pass |
| map | loaded | light | 768 | 1 | 0 | Yes | 5 | 25 | 0 | Pass |
| planner | loaded | dark | 1024 | 0 | 0 | Yes | 7 | 25 | 0 | Pass |
| planner | loaded | dark | 1280 | 0 | 0 | Yes | 7 | 25 | 0 | Pass |
| planner | loaded | dark | 1920 | 0 | 0 | Yes | 7 | 25 | 0 | Pass |
| planner | loaded | dark | 320 | 0 | 0 | Yes | 6 | 17 | 0 | Pass |
| planner | loaded | dark | 375 | 0 | 0 | Yes | 6 | 17 | 0 | Pass |
| planner | loaded | dark | 768 | 0 | 0 | Yes | 7 | 19 | 0 | Pass |
| planner | loaded | light | 1024 | 0 | 0 | Yes | 7 | 29 | 0 | Pass |
| planner | loaded | light | 1280 | 0 | 0 | Yes | 7 | 25 | 0 | Pass |
| planner | loaded | light | 1920 | 0 | 0 | Yes | 7 | 25 | 0 | Pass |
| planner | loaded | light | 320 | 0 | 0 | Yes | 6 | 19 | 0 | Pass |
| planner | loaded | light | 375 | 0 | 0 | Yes | 6 | 21 | 0 | Pass |
| planner | loaded | light | 768 | 0 | 0 | Yes | 7 | 23 | 0 | Pass |
| saved | loaded | dark | 1024 | 0 | 0 | Yes | 9 | 24 | 0 | Pass |
| saved | loaded | dark | 1280 | 0 | 0 | Yes | 9 | 24 | 0 | Pass |
| saved | loaded | dark | 1920 | 0 | 0 | Yes | 9 | 24 | 0 | Pass |
| saved | loaded | dark | 320 | 0 | 0 | Yes | 8 | 16 | 0 | Pass |
| saved | loaded | dark | 375 | 0 | 0 | Yes | 8 | 16 | 0 | Pass |
| saved | loaded | dark | 768 | 0 | 0 | Yes | 9 | 18 | 0 | Pass |
| saved | loaded | light | 1024 | 0 | 0 | Yes | 9 | 24 | 0 | Pass |
| saved | loaded | light | 1280 | 0 | 0 | Yes | 9 | 24 | 0 | Pass |
| saved | loaded | light | 1920 | 0 | 0 | Yes | 9 | 24 | 0 | Pass |
| saved | loaded | light | 320 | 0 | 0 | Yes | 8 | 14 | 0 | Pass |
| saved | loaded | light | 375 | 0 | 0 | Yes | 8 | 16 | 0 | Pass |
| saved | loaded | light | 768 | 0 | 0 | Yes | 9 | 18 | 0 | Pass |
| trip | loaded | dark | 1024 | 0 | 0 | Yes | 7 | 33 | 0 | Pass |
| trip | loaded | dark | 1280 | 0 | 0 | Yes | 7 | 33 | 0 | Pass |
| trip | loaded | dark | 1920 | 0 | 0 | Yes | 7 | 33 | 0 | Pass |
| trip | loaded | dark | 320 | 0 | 0 | Yes | 6 | 25 | 0 | Pass |
| trip | loaded | dark | 375 | 0 | 0 | Yes | 6 | 25 | 0 | Pass |
| trip | loaded | dark | 768 | 0 | 0 | Yes | 7 | 27 | 0 | Pass |
| trip | loaded | light | 1024 | 1 | 0 | Yes | 7 | 42 | 0 | Pass |
| trip | loaded | light | 1280 | 1 | 0 | Yes | 7 | 33 | 0 | Pass |
| trip | loaded | light | 1920 | 0 | 0 | Yes | 7 | 33 | 0 | Pass |
| trip | loaded | light | 320 | 1 | 0 | Yes | 6 | 31 | 0 | Pass |
| trip | loaded | light | 375 | 1 | 0 | Yes | 6 | 35 | 0 | Pass |
| trip | loaded | light | 768 | 1 | 0 | Yes | 7 | 37 | 0 | Pass |

## Representative keyboard walks

These examples show the first five stops at 375 px in light mode. Raw results record the full viewport matrix.

| Route | Stops | First five | Initial flags |
| --- | ---: | --- | --- |
| 404 | 1 | Back to dashboard | Focus returned to the browser after only one stop. · Skip link was not the first stop. |
| about | 62 | Skip to main content → Open navigation → WeatherWise AI home → Location search → Clear all | None |
| assistant | 22 | Skip to main content → Open navigation → WeatherWise AI home → Location search → Clear all | Unnamed: div:nth-child(3) > div:nth-child(4) > #main-content > div:nth-child(1) > footer:nth-child(3) > form:nth-child(1) > div:nth-child(2) > #assistant-message-input |
| compare | 26 | Skip to main content → Open navigation → WeatherWise AI home → Location search → Clear all | None |
| dashboard | 12 | Skip to main content → Open navigation → WeatherWise AI home → Location search → Clear all | None |
| history | 15 | Skip to main content → Open navigation → WeatherWise AI home → Location search → Clear all | Focus cycled inside the page. |
| map | 23 | Skip to main content → Open navigation → WeatherWise AI home → Location search → Clear all | None |
| planner | 21 | Skip to main content → Open navigation → WeatherWise AI home → Location search → Clear all | None |
| saved | 16 | Skip to main content → Open navigation → WeatherWise AI home → Location search → Clear all | None |
| trip | 35 | Skip to main content → Open navigation → WeatherWise AI home → Location search → Clear all | None |

## Incomplete rule totals

- color-contrast 1108
- label-content-name-mismatch 228
- aria-prohibited-attr 55
- aria-hidden-focus 12

## Examples for each violation rule


## Supplemental scans

| Run | Cases | Axe | Incomplete |
| --- | ---: | ---: | ---: |
| playground | 2 | 0 | 351 |
| failure-states | 4 | 0 | 20 |
| quick-fixtures | 58 | 0 | 1224 |

The run directory under `reports/a11y/` contains raw findings, first focus stops, geometry checks and screenshots.
