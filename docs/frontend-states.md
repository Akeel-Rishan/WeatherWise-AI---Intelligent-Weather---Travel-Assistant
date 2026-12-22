# Frontend states

The Compare playground includes empty, loading, clear, slight, tie, partial, saved, and error examples. The live comparison moves focus to the results heading after a new request succeeds and announces the leader or tie. Changing the date, order, activity, duration or unit starts a new query. See [Destination comparison](destination-comparison.md).

The planner playground includes empty, loading, forecast error, ready, saved, no-window and missing-data samples, plus the activity chat card. The planner holds the prior result during day and duration changes. A location, activity or unit change loads the new query without displaying a mismatched result. A completed interactive change focuses the summary heading without scrolling and announces the best time, score and recommendation. See [the plan API](api-activities.md).

## Dashboard weather summary

The summary waits for the current location and unit's overview. The hero renders independently. A location or unit change reserves the skeleton until matching data arrives. A local-period rollover keeps the previous summary dimmed while refreshing. Template mode displays “Auto summary,” stale weather displays “Saved data,” and a retryable failure shows an inline Retry action. Offline and weather-provider failures hide the card. The playground shows these states. [Summary details](./ai-summary.md)

The Weather History Explorer and Saved records use the shared error card, retry control, offline banner, delayed skeleton, and live region. The saved-records views preserve the unit of each stored response.

| State                         | Saved records                                                               | Saved record detail                                                                    |
| ----------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| First request                 | Reserved table or card skeleton appears after the loading delay             | A cached list summary fills the header while a skeleton reserves room for the readings |
| Search, sort, or page request | Previous rows remain visible with reduced opacity and `aria-busy`           | The current record stays visible while it refreshes                                    |
| Error without data            | Retry card, including a throttle cooldown and Clear filters when applicable | Retry card or the dedicated not-found state for unknown or malformed IDs               |
| Error with data               | Existing rows stay visible with the shared refresh-failure banner           | Saved weather stays visible with the shared refresh-failure banner                     |
| Offline                       | Loaded rows remain available and write actions are disabled                 | Loaded readings remain available and write actions are disabled                        |
| Empty                         | Separate messages for an empty collection and no filter matches             | A valid, readable record without measurements uses the shared Explorer empty state     |
| Degraded                      | Needs refresh badge when the API marks the summary degraded                 | Refresh notice replaces the unreadable weather charts and daily table                  |
| Write pending                 | The affected row is dimmed and marked busy                                  | The current record stays on screen while the write runs                                |

The Saved records URL carries the search, filters, sort, page size and page. Default values are omitted. Search settles after 300 ms. Search, filter, sort, page-size changes and page corrections replace the current entry. Explicit page navigation pushes an entry so Back and Forward can revisit pages. A settled page change scrolls to and focuses the list heading once. The list stores its query in the current tab’s session storage for the detail view’s back link.

Desktop headers sort Location, Date range and Saved. Date range sorts by start date by default. The sort selector is available at every width and also offers end date and last updated in both directions. The active date or timestamp header reflects the selected sort.

The live region announces “1 record found”, “N records found”, “No records found” or “Page X of Y” after the new result settles.

## Trip plan

`/dev/states` includes the trip empty, loading, offline, forecast failure, stale, travel, indoor, carry-light and overview variants. The overview query starts after the forecast plan succeeds for the same inputs and reserves space independently. The trip stores its inputs in the URL. Only packing ticks and custom checklist labels are stored locally, under `ww-packing-v1`. Its plan key includes the resolved dates, destination coordinates, trip type, activities, preferences, travel days and rules version. It omits the display unit so changing units preserves packing progress.
## Motion and weather effects

The development playground has a Weather effects section with seven conditions. Expand a condition to see each intensity in playing, paused and static modes. The samples use the shared effect renderer and respect the browser's reduced-motion preference. The stress samples show a long place name, a negative temperature, a long action label, 500-character notes and a 50-message transcript. See [Motion and weather effects](motion.md).

## Server wake-up

The first API call, including streaming chat and CSV exports, shares a background health probe. After 2.5 seconds the shell displays an accessible wait banner. The default production budget is 90 seconds. After failure, the original call proceeds with its usual timeout and the banner offers a retry. The state playground previews waiting and failed states.
