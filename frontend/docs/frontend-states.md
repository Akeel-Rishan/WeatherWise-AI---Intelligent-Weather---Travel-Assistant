# Frontend data states

| Dashboard state                  | What appears                                                                                                                                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No location                      | Search, current location, and popular destinations.                                                                                                                                                                 |
| New location, pending            | Reserved space immediately. Skeletons appear after 150 ms and stay for at least 400 ms.                                                                                                                             |
| Loaded                           | Current weather, nine weather details, and the hourly, daily, and chart forecast.                                                                                                                                   |
| Refreshing or changing units     | Keep the current readings and their own units visible. Dim during a unit change.                                                                                                                                    |
| Background error with readings   | Keep the readings and show one refresh banner with Retry when applicable.                                                                                                                                           |
| Provider returned saved readings | Show the Saved data badge. Hide it while the refresh or offline banner is visible.                                                                                                                                  |
| Failed load without data         | Show the error card, a suitable Retry, and the location search action. On successful Retry, focus the weather heading without scrolling.                                                                            |
| Offline with data                | Show the offline banner and keep the readings. Active queries refresh on reconnect.                                                                                                                                 |
| Offline without data             | Show the offline banner and explain that there is no saved forecast for this location. The next fetch waits for the connection.                                                                                     |
| Location changes mid-error       | Clear the prior location’s weather and selected day. The new location follows its own loading or error state.                                                                                                       |
| Units change mid-error           | If readings are available, fetch the target unit before committing it. Failure leaves the previous selection and readings in place and offers Retry. With no readings, fetch the requested unit as an initial load. |
| Selected-day failure             | Keep daily cards and the five-day charts usable. Show the error in the timeline. Back returns focus to the selected card.                                                                                           |

## Error taxonomy

| Kind         | Trigger                           | Retry                                                                                   |
| ------------ | --------------------------------- | --------------------------------------------------------------------------------------- |
| Offline      | Browser reports a lost connection | On reconnect                                                                            |
| Network      | Browser fetch failed              | Automatic and manual                                                                    |
| Timeout      | Client request deadline reached   | Automatic and manual                                                                    |
| Rate-limited | HTTP 429                          | Manual after Retry-After, or a 15-second local fallback when the browser cannot read it |
| Upstream     | HTTP 5xx or a provider failure    | Automatic for 5xx, also manual                                                          |
| Validation   | HTTP 400 or a validation code     | Update the request or selection                                                         |
| Not found    | HTTP 404 or a not-found code      | Change the request                                                                      |
| Parse        | Unexpected success response       | Manual                                                                                  |
| Unknown      | Other unrecognized errors         | Manual when appropriate                                                                 |
| Ignore       | Canceled or superseded request    | No feedback                                                                             |

Use the common query policy for two retries on network, timeout, and 5xx failures, with exponential backoff and jitter. Mutations do not auto-retry. Cross-origin servers must expose the Retry-After header or include the value in their error envelope for the browser to use the exact server deadline. The current Express CORS policy exposes X-Request-Id. The frontend does not change that policy.

## Adding a data section

1. Subscribe in a hook. Use the normal query client and pass the observation’s own metadata to number formatters. Fetch each distinct location/unit once and share the response with child widgets.
2. Reserve the real layout during the delay. Use the shared surfaces and Skeleton primitives for a new location, a shared error for a failed load, and dimming for a refresh that retains old readings. Search results render their loading state immediately.
3. Reuse ErrorState for a local failure and let the parent own background-refresh messaging. Put a render boundary around the independently recoverable widget.
4. Use the global announcement region for changes that need to be spoken. Hide skeleton shapes and label the busy container.
5. Check light and dark, reduced motion, keyboard recovery, and both narrow and wide layouts. Use the development-only `/dev/states` route for comparisons.
