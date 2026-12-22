# Live smoke

From the repository root, set LIVE_API_URL and LIVE_WEB_URL to their production origins and run:

```powershell
npm run smoke:live --prefix backend
npm run test:e2e:live
```

Use a clean browser context. The API smoke wakes liveness, checks PostgreSQL, CORS, security headers, OpenAPI, supported data and JSON error envelopes. The browser smoke loads public routes, compares its warm hero time with 3 seconds and verifies a summary. By default the browser requests the real deterministic summary with `mode=template`, and the API validates the SSE route with an invalid body. Both checks default to read-only and avoid paid model calls. They write reports under `reports/live`. Browser diagnostics store policy directive names and unexpected host names.

Set LIVE_ALLOW_AI=1 for a real chat check, which can consume provider quota. Set LIVE_ALLOW_WRITES=1 only when authorized to create and clean up one tagged record in the target database. Each opt-in can be used independently. The API checks create, read, notes edit, CSV and cleanup by unique tag. The browser performs the save flow and cleans up the tagged record in teardown. Review the tag if an interrupted job or API outage prevents cleanup.

For local rehearsal in one terminal use `npm run db:test:up` and `npm run e2e:stack`. In another terminal set the same E2E_FRONTEND_PORT when overriding 3100, then run:

```powershell
$env:LIVE_TARGET = 'local'
npm run smoke:live --prefix backend -- --target local
npm run test:e2e:live
npm run e2e:stack:down
```

For an explicit real chat stream, set the Render origin and use PowerShell to build one JSON request with a safe known location.

```powershell
$body = '{"message":"Will it rain today?","context":{"unit":"celsius","selectedLocation":{"name":"Colombo","latitude":6.9271,"longitude":79.8612,"timezone":"Asia/Colombo"}}}'
$body | curl.exe -fsSN "$env:LIVE_API_URL/api/ai/chat/stream" -H "Content-Type: application/json" --data-binary '@-'
```

Check that a session event is followed by status updates and a final event. Clear opt-in environment variables after testing. For live cold-start timing wait at least 20 minutes idle before the first request. Record first-hit and warm timings separately.
