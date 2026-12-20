# Numeric weather grounding

The verifier has a separate `score` claim class for `N/100`, `score of N`, `scored N`, `N% suitable`, `N% suitability`, and `suitability [score] [of] N`. These spans are excluded from percent matching. Bare percentages are verified as weather percentages. Score claims require a score fact from a tool result with a tolerance of one point. See [Activity scoring](activity-scoring.md).

The verifier indexes measured numbers from successful tools in the current turn. It recognizes temperatures (Celsius, Fahrenheit or bare degrees), rain probabilities and percentages, wind and gust speeds, precipitation, pressure, and UV. Negative values, explicit ranges, and rounding phrases are supported. Times, dates, list numbers, and phrases such as “three days” are outside this check. A bare degree mark uses the caller's temperature unit.

| Measurement class                         |       Maximum absolute difference |
| ----------------------------------------- | --------------------------------: |
| Temperature                               | 0.6 °C or °F in the caller's unit |
| Wind speed or gust                        |                          0.6 km/h |
| Precipitation                             |                            0.6 mm |
| UV index                                  |                               0.6 |
| Humidity, cloud cover or rain probability |                1 percentage point |
| Pressure                                  |                             1 hPa |

Each range endpoint is checked independently. `29.6°C` can support “30°C”, and a temperature of `24°C` cannot support “24%”. An explicit temperature unit different from the caller's is rejected. Saved weather facts retain the stored unit. The index caps raw facts at 400 and derived facts at 300. Derived differences and midpoints use temperatures in the same tool result and unit, and the verifier looks for nearby comparison or average wording. Derived rain totals use complete returned daily amounts. Known guidance thresholds are accepted only as explicit judgment rules with retrieved weather data.

A numeric claim with no usable tool facts is unsupported. The orchestrator requests one correction and forces a tool call when a first answer made measurements without retrieving weather. If needed, it renders the deterministic response using the successful tool results. In this case the response records the failed grounding verdict alongside the fallback reply. Disabling `AI_GROUNDING_ENABLED` marks model verification as skipped for evaluation.

The verifier checks numbers and units. It cannot verify qualitative conditions, place attribution, exact date and time associations, or causal conclusions. Even a correct number can be attached to the wrong hour or place. Same-class values can coincidentally match, and the derived temperature checks can accept a midpoint or difference from different readings within one result. Explicit units and language outside the supported patterns can evade extraction. These limits matter when interpreting the evaluation score. Review representative live transcripts against their tool outputs.
