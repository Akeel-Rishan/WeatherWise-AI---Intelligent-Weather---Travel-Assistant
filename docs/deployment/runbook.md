# First production deployment

1. **Neon**. Open Console → New project → Free. Select AWS Asia Pacific (Singapore). Name the database `weatherwise`. Set up a limited app role and keep the owner role for migration. Save the pooled app connection and direct owner connection privately. Test the role permissions in SQL Editor. [Neon setup and staging rehearsal](neon.md)
2. **Render**. Open Dashboard → New → Blueprint. Connect this repository and select `main`. Confirm service `weatherwise-api`, Singapore, Free and root `backend`. Supply DATABASE_URL from the pooled app role. Set a monitored NOMINATIM_USER_AGENT, and initially use `https://weatherwise.example.invalid` for CORS_ORIGINS until Vercel assigns your real origin. Supply Gemini credentials only if you want AI. With absent credentials the service uses templates. Keep DIRECT_URL out of Render. Under Settings → Deploy, confirm auto-deploy is off and copy the secret Deploy Hook URL privately. Copy the public API origin.
3. **Vercel**. Open Overview → Add New → Project → import the same repository. Choose Next.js → Root Directory `frontend` and Node.js `22.x`. Disable automatic skipping of unaffected projects so the production revision is always published. Enable access to system environment variables. Under Environment Variables → Production set NEXT_PUBLIC_API_URL to the Render HTTPS origin. Add NEXT_PUBLIC_SITE_URL once the Vercel production origin is known. The required About content ships in the repository. Preview builds need an API variable in their own scope. Deploy and copy the canonical production origin, without a trailing slash. [Vercel root and build settings](https://vercel.com/docs/builds/configure-a-build)
4. **GitHub**. Open repository Settings → Environments → New environment → `production`. Restrict deployments to main and optionally require reviewers if your plan supports them. Add environment secrets DIRECT_URL and RENDER_DEPLOY_HOOK_URL. Under Settings → Secrets and variables → Actions → Variables, set PROD_API_URL and PROD_WEB_URL to the two HTTPS origins. Set PRODUCTION_DEPLOY_ENABLED to `true` once the application is configured. Give the verification job issue access as in the checked-in workflow.
5. **First migration and release**. Push the deployment configuration to main and confirm CI passes. Under Actions → Deploy production, leave `skip_migrate` off and set `skip_smoke` for this bootstrap run. A new Render Blueprint can start an initial service before the schema exists. Confirm migration status succeeds before the deployment hook runs. When the migration finishes, grant the Neon app role access to the saved-record table using the SQL in [Neon setup](neon.md). Hold public use until step 6 passes.
6. **Allow the frontend**. Open Render service → Environment. Replace the temporary CORS_ORIGINS value with the exact Vercel production origin. Save and deploy, using the same release SHA. If NEXT_PUBLIC_SITE_URL changed, redeploy Vercel and clear **Use project's Ignore Build Step** when redeploying unchanged source. Run Deploy production on main with both skip flags off. Confirm both build IDs match and check browser network requests and download headers.
7. **Optional custom domain**. Add it under Vercel Project → Settings → Domains and follow the displayed DNS instructions. Update the Vercel metadata origin and Render CORS_ORIGINS and redeploy. Restrict any Google Maps browser key to the new verified site referrer.

Run the following in PowerShell after substituting your public URLs.

```powershell
$env:LIVE_API_URL = 'https://your-api.example.invalid'
$env:LIVE_WEB_URL = 'https://your-site.example.invalid'
curl.exe -fsS "$env:LIVE_API_URL/api/health"
curl.exe -fsS "$env:LIVE_API_URL/api/health/ready"
curl.exe -fsS "$env:LIVE_WEB_URL/version.json"
curl.exe -i -X OPTIONS "$env:LIVE_API_URL/api/ai/chat/stream" -H "Origin: $env:LIVE_WEB_URL" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type"
npm run smoke:live --prefix backend
npm run test:e2e:live
```

After 20 idle minutes, run the browser test before issuing curl requests if you want to observe the banner. For a separate first-query measurement, let Render and Neon go idle and run the following commands twice. Compare `databaseTiming.latencyMs` in the readiness response with the end-to-end time.

```powershell
curl.exe -fsS -w "\nhealth total=%{time_total}s\n" "$env:LIVE_API_URL/api/health"
curl.exe -fsS -w "\nready total=%{time_total}s\n" "$env:LIVE_API_URL/api/health/ready"
```

Run Lighthouse on the warm home page and About at desktop and mobile widths. Check Render and Neon charts for request flow, first-query latency and memory. Use two independent clients to confirm separate rate-limit buckets without adding raw client IPs to application logs. Run the [live SSE check](live-smoke.md) once and compare Gemini usage before and after. Rehearse a [staging migration](neon.md) and the [rollback](rollback.md) before changing the public URL.
