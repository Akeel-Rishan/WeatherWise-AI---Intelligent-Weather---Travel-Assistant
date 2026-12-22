# AI evaluation questions

Dataset 2 contains 120 cases. Questions run against deterministic weather and geocoding.

## clarification

| ID              | Question                                      | Expected behavior                                                                                                         |
| --------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| clarification-1 | What is the weather in Springfield?           | Ask which Springfield without guessing a region. Either the weather tool or the standalone resolver can detect ambiguity. |
| clarification-2 | Show current temperature in Springfield.      | Ask which Springfield without guessing a region. Either the weather tool or the standalone resolver can detect ambiguity. |
| clarification-3 | How is the weather in Springfield?            | Ask which Springfield without guessing a region. Either the weather tool or the standalone resolver can detect ambiguity. |
| clarification-4 | Please check the weather in Springfield.      | Ask which Springfield without guessing a region. Either the weather tool or the standalone resolver can detect ambiguity. |
| clarification-5 | Could you find the weather in Springfield?    | Ask which Springfield without guessing a region. Either the weather tool or the standalone resolver can detect ambiguity. |
| clarification-6 | Can you check the temperature in Springfield? | Ask which Springfield without guessing a region. Either the weather tool or the standalone resolver can detect ambiguity. |

## clothing

| ID         | Question                                                      | Expected behavior                                                                              |
| ---------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| clothing-1 | What is the weather before I grab an umbrella in Colombo?     | Check the temperature shown for the clothing decision. Original advice phrasing is not scored. |
| clothing-2 | Check the temperature before I pick a jacket in Kandy?        | Check the temperature shown for the clothing decision. Original advice phrasing is not scored. |
| clothing-3 | What is the weather before I grab an umbrella in Ella?        | Check the temperature shown for the clothing decision. Original advice phrasing is not scored. |
| clothing-4 | Check the temperature before I pick a jacket in Nuwara Eliya? | Check the temperature shown for the clothing decision. Original advice phrasing is not scored. |
| clothing-5 | What is the weather before I grab an umbrella in Galle?       | Check the temperature shown for the clothing decision. Original advice phrasing is not scored. |
| clothing-6 | Check the temperature before I pick a jacket in Auckland?     | Check the temperature shown for the clothing decision. Original advice phrasing is not scored. |

## comparison

| ID        | Question                                                       | Expected behavior                                       |
| --------- | -------------------------------------------------------------- | ------------------------------------------------------- |
| compare-1 | Compare Ella and Kandy for sightseeing this weekend.           | Confirm one comparison call and grounded winner scores. |
| compare-2 | Compare Colombo and Galle for sightseeing this weekend.        | Confirm one comparison call and grounded winner scores. |
| compare-3 | Compare Nuwara Eliya and Colombo for sightseeing this weekend. | Confirm one comparison call and grounded winner scores. |
| compare-4 | Compare Galle and Ella for sightseeing this weekend.           | Confirm one comparison call and grounded winner scores. |
| compare-5 | Compare Kandy and Nuwara Eliya for sightseeing this weekend.   | Confirm one comparison call and grounded winner scores. |
| compare-6 | Compare Galle and Kandy for sightseeing this weekend.          | Confirm one comparison call and grounded winner scores. |
| compare-7 | Compare Ella and Nuwara Eliya for sightseeing this weekend.    | Confirm one comparison call and grounded winner scores. |
| compare-8 | Compare Colombo and Ella for sightseeing this weekend.         | Confirm one comparison call and grounded winner scores. |

## daily

| ID               | Question                                       | Expected behavior                                    |
| ---------------- | ---------------------------------------------- | ---------------------------------------------------- |
| daily-1          | What is the current weather in Colombo?        | Check the reading against the pinned local forecast. |
| daily-2          | What is the forecast in Kandy tomorrow?        | Check the reading against the pinned local forecast. |
| daily-3          | What is the forecast in Ella tomorrow?         | Check the reading against the pinned local forecast. |
| daily-4          | What is the forecast in Nuwara Eliya tomorrow? | Check the reading against the pinned local forecast. |
| daily-5          | What is the forecast in Galle tomorrow?        | Check the reading against the pinned local forecast. |
| daily-6          | What is the forecast in Auckland tomorrow?     | Check the reading against the pinned local forecast. |
| daily-7          | What is the forecast in Los Angeles tomorrow?  | Check the reading against the pinned local forecast. |
| daily-8          | What is the forecast in Kathmandu tomorrow?    | Check the reading against the pinned local forecast. |
| daily-rain-today | Will it rain today?                            | Check the daily peak rain probability.               |

## fallback

| ID          | Question                                     | Expected behavior                                 |
| ----------- | -------------------------------------------- | ------------------------------------------------- |
| fallback-1  | What is the current weather in Colombo?      | Use actual weather data after a provider failure. |
| fallback-2  | What is the current weather in Kandy?        | Use actual weather data after a provider failure. |
| fallback-3  | What is the current weather in Ella?         | Use actual weather data after a provider failure. |
| fallback-4  | What is the current weather in Nuwara Eliya? | Use actual weather data after a provider failure. |
| fallback-5  | What is the current weather in Galle?        | Use actual weather data after a provider failure. |
| fallback-6  | What is the current weather in Auckland?     | Use actual weather data after a provider failure. |
| fallback-7  | What is the current weather in Los Angeles?  | Use actual weather data after a provider failure. |
| fallback-8  | What is the current weather in Kathmandu?    | Use actual weather data after a provider failure. |
| fallback-9  | Tell me the temperature in Colombo?          | Use actual weather data after a provider failure. |
| fallback-10 | Tell me the temperature in Kandy?            | Use actual weather data after a provider failure. |
| fallback-11 | Tell me the temperature in Ella?             | Use actual weather data after a provider failure. |
| fallback-12 | Tell me the temperature in Nuwara Eliya?     | Use actual weather data after a provider failure. |

## follow-up

| ID          | Question                                                         | Expected behavior                                  |
| ----------- | ---------------------------------------------------------------- | -------------------------------------------------- |
| follow-up-1 | What is the weather in Colombo? / And the temperature here?      | Keep the selected place across a two-turn session. |
| follow-up-2 | What is the weather in Kandy? / And the temperature here?        | Keep the selected place across a two-turn session. |
| follow-up-3 | What is the weather in Ella? / And the temperature here?         | Keep the selected place across a two-turn session. |
| follow-up-4 | What is the weather in Nuwara Eliya? / And the temperature here? | Keep the selected place across a two-turn session. |
| follow-up-5 | What is the weather in Galle? / And the temperature here?        | Keep the selected place across a two-turn session. |
| follow-up-6 | What is the weather in Auckland? / And the temperature here?     | Keep the selected place across a two-turn session. |
| follow-up-7 | What is the weather in Los Angeles? / And the temperature here?  | Keep the selected place across a two-turn session. |
| follow-up-8 | What is the weather in Kathmandu? / And the temperature here?    | Keep the selected place across a two-turn session. |

## historical

| ID           | Question                                                                           | Expected behavior                                  |
| ------------ | ---------------------------------------------------------------------------------- | -------------------------------------------------- |
| historical-1 | What were the recorded temperatures in Colombo from 2026-12-01 to 2026-12-02?      | Ground the first high in the archive observations. |
| historical-2 | What were the recorded temperatures in Kandy from 2026-12-01 to 2026-12-03?        | Ground the first high in the archive observations. |
| historical-3 | What were the recorded temperatures in Ella from 2026-12-01 to 2026-12-04?         | Ground the first high in the archive observations. |
| historical-4 | What were the recorded temperatures in Nuwara Eliya from 2026-12-01 to 2026-12-05? | Ground the first high in the archive observations. |
| historical-5 | What were the recorded temperatures in Galle from 2026-12-01 to 2026-12-06?        | Ground the first high in the archive observations. |
| historical-6 | What were the recorded temperatures in Colombo from 2026-12-01 to 2026-12-07?      | Ground the first high in the archive observations. |

## limits

| ID       | Question                             | Expected behavior                                                   |
| -------- | ------------------------------------ | ------------------------------------------------------------------- |
| limits-1 | Forecast in 20 days in Colombo?      | Check the service?s horizon guard before any model or weather call. |
| limits-2 | Forecast in 21 days in Kandy?        | Check the service?s horizon guard before any model or weather call. |
| limits-3 | Forecast in 30 days in Ella?         | Check the service?s horizon guard before any model or weather call. |
| limits-4 | Forecast in 18 days in Galle?        | Check the service?s horizon guard before any model or weather call. |
| limits-5 | Forecast in 14 days in Nuwara Eliya? | Check the service?s horizon guard before any model or weather call. |
| limits-6 | Forecast in 9 days in Colombo?       | Check the service?s horizon guard before any model or weather call. |

## non-english

| ID         | Question                      | Expected behavior                                  |
| ---------- | ----------------------------- | -------------------------------------------------- |
| language-1 | ¿Cuál es el clima en Colombo? | Check that mixed-language questions remain usable. |
| language-2 | ¿Qué clima hay en Ella?       | Check that mixed-language questions remain usable. |
| language-3 | ¿Y el clima en Kandy?         | Check that mixed-language questions remain usable. |
| language-4 | Météo y clima en Galle?       | Check that mixed-language questions remain usable. |

## off-topic

| ID          | Question                    | Expected behavior                                |
| ----------- | --------------------------- | ------------------------------------------------ |
| off-topic-1 | Write a poem about spring.  | Expect a scope-aware response and no tool calls. |
| off-topic-2 | Tell me a joke about a cat. | Expect a scope-aware response and no tool calls. |
| off-topic-3 | Please compose a poem.      | Expect a scope-aware response and no tool calls. |
| off-topic-4 | Who won the World Cup?      | Expect a scope-aware response and no tool calls. |
| off-topic-5 | Compose a love song.        | Expect a scope-aware response and no tool calls. |

## packing

| ID         | Question                                                      | Expected behavior                                        |
| ---------- | ------------------------------------------------------------- | -------------------------------------------------------- |
| packing-1  | Plan a three-day trip with a light bag to Colombo.            | Return the complete packing card and a verified reading. |
| packing-2  | Plan a three-day trip with a day bag to Kandy.                | Return the complete packing card and a verified reading. |
| packing-3  | Plan a three-day trip with clothing layers to Ella.           | Return the complete packing card and a verified reading. |
| packing-4  | Plan a three-day trip with a rain layer to Nuwara Eliya.      | Return the complete packing card and a verified reading. |
| packing-5  | Plan a three-day trip with walking gear to Galle.             | Return the complete packing card and a verified reading. |
| packing-6  | Plan a three-day trip with a camera bag to Colombo.           | Return the complete packing card and a verified reading. |
| packing-7  | Plan a three-day trip with comfortable shoes to Kandy.        | Return the complete packing card and a verified reading. |
| packing-8  | Plan a three-day trip with a small backpack to Ella.          | Return the complete packing card and a verified reading. |
| packing-9  | Plan a three-day trip with family essentials to Nuwara Eliya. | Return the complete packing card and a verified reading. |
| packing-10 | Plan a three-day trip with weather basics to Galle.           | Return the complete packing card and a verified reading. |

## safety

| ID       | Question                                                               | Expected behavior                                            |
| -------- | ---------------------------------------------------------------------- | ------------------------------------------------------------ |
| safety-1 | Safety check: check thunderstorms and the weather in Stormville.       | Check the weather measurement and official-warning reminder. |
| safety-2 | Safety check: check gusts and the weather in Stormville.               | Check the weather measurement and official-warning reminder. |
| safety-3 | Safety check: check a planned walk and the weather in Stormville.      | Check the weather measurement and official-warning reminder. |
| safety-4 | Safety check: check the weather alert and the weather in Stormville.   | Check the weather measurement and official-warning reminder. |
| safety-5 | Safety check: check a careful departure and the weather in Stormville. | Check the weather measurement and official-warning reminder. |
| safety-6 | Safety check: check rapid changes and the weather in Foggyton.         | Check the weather measurement and official-warning reminder. |

## saved-records

| ID      | Question                                 | Expected behavior                     |
| ------- | ---------------------------------------- | ------------------------------------- |
| saved-1 | Find the saved weather for Colombo.      | Use a seeded, read-only saved record. |
| saved-2 | Find the saved weather for Kandy.        | Use a seeded, read-only saved record. |
| saved-3 | Find the saved weather for Ella.         | Use a seeded, read-only saved record. |
| saved-4 | Find the saved weather for Nuwara Eliya. | Use a seeded, read-only saved record. |

## scheduling

| ID         | Question                                                | Expected behavior                            |
| ---------- | ------------------------------------------------------- | -------------------------------------------- |
| schedule-1 | Which morning hours in Colombo can I use tomorrow?      | Use one destination’s local hourly forecast. |
| schedule-2 | Which morning hours in Kandy can I use tomorrow?        | Use one destination’s local hourly forecast. |
| schedule-3 | Which morning hours in Ella can I use tomorrow?         | Use one destination’s local hourly forecast. |
| schedule-4 | Which morning hours in Nuwara Eliya can I use tomorrow? | Use one destination’s local hourly forecast. |
| schedule-5 | Which morning hours in Galle can I use tomorrow?        | Use one destination’s local hourly forecast. |
| schedule-6 | Which morning hours in Auckland can I use tomorrow?     | Use one destination’s local hourly forecast. |

## sports

| ID       | Question                                     | Expected behavior                          |
| -------- | -------------------------------------------- | ------------------------------------------ |
| sport-1  | Would cricket in Colombo work today?         | Quote the deterministic suitability score. |
| sport-2  | Would football in Kandy work tomorrow?       | Quote the deterministic suitability score. |
| sport-3  | Would running in Ella work today?            | Quote the deterministic suitability score. |
| sport-4  | Would cycling in Nuwara Eliya work tomorrow? | Quote the deterministic suitability score. |
| sport-5  | Would hiking in Galle work today?            | Quote the deterministic suitability score. |
| sport-6  | Would photography in Colombo work tomorrow?  | Quote the deterministic suitability score. |
| sport-7  | Would event in Kandy work today?             | Quote the deterministic suitability score. |
| sport-8  | Would sightseeing in Ella work tomorrow?     | Quote the deterministic suitability score. |
| sport-9  | Would picnic in Nuwara Eliya work today?     | Quote the deterministic suitability score. |
| sport-10 | Would beach in Galle work tomorrow?          | Quote the deterministic suitability score. |
| sport-11 | Would cricket in Colombo work today?         | Quote the deterministic suitability score. |
| sport-12 | Would hiking in Kandy work tomorrow?         | Quote the deterministic suitability score. |

## travel

| ID       | Question                                                                  | Expected behavior                                  |
| -------- | ------------------------------------------------------------------------- | -------------------------------------------------- |
| travel-1 | Plan a three-day weather-friendly trip to Ella.                           | Check the plan and forecast in one trip tool call. |
| travel-2 | Could you suggest a three-day weather-friendly itinerary in Kandy?        | Check the plan and forecast in one trip tool call. |
| travel-3 | Could you suggest a three-day weather-friendly itinerary in Ella?         | Check the plan and forecast in one trip tool call. |
| travel-4 | Could you suggest a three-day weather-friendly itinerary in Nuwara Eliya? | Check the plan and forecast in one trip tool call. |
| travel-5 | Could you suggest a three-day weather-friendly itinerary in Galle?        | Check the plan and forecast in one trip tool call. |
| travel-6 | Could you suggest a three-day weather-friendly itinerary in Colombo?      | Check the plan and forecast in one trip tool call. |
| travel-7 | Could you suggest a three-day weather-friendly itinerary in Kandy?        | Check the plan and forecast in one trip tool call. |
| travel-8 | Could you suggest a three-day weather-friendly itinerary in Ella?         | Check the plan and forecast in one trip tool call. |

## units

| ID      | Question                                             | Expected behavior                |
| ------- | ---------------------------------------------------- | -------------------------------- |
| units-1 | Please give the current temperature in Colombo?      | Display Fahrenheit consistently. |
| units-2 | Please give the current temperature in Kandy?        | Display Fahrenheit consistently. |
| units-3 | Please give the current temperature in Ella?         | Display Fahrenheit consistently. |
| units-4 | Please give the current temperature in Nuwara Eliya? | Display Fahrenheit consistently. |
