# AI Assistant frontend

The `/assistant` route consumes the endpoints documented in [AI chat contract](ai-chat-contract.md). The frontend sends the current unit and, when available, the selected place with coordinates rounded to four decimals. The response controls the unit of the reply and all weather cards. Switching the unit affects future questions.

## Transport and rendering

The streaming client parses UTF-8 incrementally, accepts LF and CRLF framing, combines multiline data, and handles a final frame at EOF. It validates known events and the final response with Zod. Pre-stream JSON errors and in-stream error events use the app's normal error copy and retry behavior. If the browser cannot expose the streaming body, the client calls the non-streaming endpoint. The 45-second idle watchdog counts heartbeat bytes. The independent 40-second request deadline always expires first under the default settings.

The backend sends compact conditions as an object on current-weather cards and as a label on forecast and hourly cards. Current weather contains an object for the UV level. Fallback can contain both forecast and current weather, and normally has no suggestions. Retry timing can be supplied in the header or in the JSON error details.

Replies render through a restricted text formatter. It supports paragraphs, line breaks, lists and bold. HTML and link syntax stay as text. Saved notes are also rendered as plain text, including pairs of asterisks. The transcript log announces replies. The app-wide live region handles phases, errors and the session-reset notice.

## Session and privacy behavior

The transcript is stored in this tab's session storage. The server keeps its separate session in memory. The browser stores a maximum of 50 messages and does not store drafts. Failed messages keep their error kind and message for recovery. An interrupted send restores as a failed message with Retry. New chat clears session storage and requests deletion of the server session.

A `q` query value can prefill the composer without sending. Future Dashboard and Travel Planner entry points can use this parameter.

## Manual browser verification

- With Gemini configured, ask about a weekend in Nuwara Eliya and follow up about hiking. Check that the new reply keeps the place and time, and that Details shows the tool labels, interpretation and sources. Switch the unit between questions and confirm earlier cards keep their original unit.
- Test Stop during a live Gemini request, real process restarts, a dropped connection, and slow-network throttling. Check the conditional Retry behavior for session conflict, rate limit and daily cap.
- On a phone, open the software keyboard and verify that the composer stays visible. With a screen reader, listen for progress, a completed answer, and the clarification options. Run Lighthouse accessibility on a populated transcript.
