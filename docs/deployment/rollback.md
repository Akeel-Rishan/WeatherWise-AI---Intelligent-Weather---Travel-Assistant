# Rollback decision guide

1. **AI cost or model outage only.** Set AI_ENABLED=false under Render → Environment and restart the service. Check `/api/ai/status` for disabled-by-config and verify a template response.
2. **CORS lockout.** Set CORS_ORIGINS to the exact current Vercel canonical origin and restart or redeploy the same commit. Use the preflight command in the runbook. Keep preview CORS off until this passes.
3. **Frontend regression.** In Vercel → Deployments select the last known-good build → menu → Promote to Production, or use Instant Rollback if shown. Cancel a defective pending build first. Confirm its production alias and `/version.json`. API/frontend version polling will report different commits during a deliberate single-component rollback.
4. **Backend regression.** In Render → Deploys select the previous successful compatible commit and roll back, or use Manual Deploy → Deploy a specific commit. Keep auto-deploy disabled. Confirm liveness commit, DB readiness and read-only smoke.
5. **Schema or data incident.** Prefer a corrective forward migration over reversing DDL. If data cannot be repaired, pause public writes, take a backup, and restore to a separate Neon branch through **Branches → Restore** or Instant Restore. Check loss between the restore point and current writes, test the prior API against the recovered branch, and update both runtime and migration connection strings only after verifying the data. Follow up with a forward migration.

Return to normal later by redeploying a verified release through Actions. [Render deploys](https://render.com/docs/deploys) · [Vercel deployments](https://vercel.com/docs/deployments) · [Neon branching](https://neon.com/docs/manage/branches)
