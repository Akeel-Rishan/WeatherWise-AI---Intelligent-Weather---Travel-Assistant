# WeatherWise deployment

```mermaid
flowchart LR
    B["Browser"] --> V["Vercel · Next.js"]
    B -->|"HTTPS and SSE"| R["Render Singapore · Express"]
    R -->|"Pooled app role"| N["Neon AWS Singapore · PostgreSQL"]
    R --> W["Open-Meteo and Nominatim"]
    R --> G["Gemini optional"]
    C["GitHub Actions"] -->|"Direct owner connection"| N
    C -->|"Deploy exact commit after migration"| R
    C -->|"Verify commits and smoke"| V
```

Vercel publishes the frontend and its version endpoint. The browser talks directly to Render so chat streaming follows the Express SSE path. Migrating is an explicit GitHub job. Runtime has only the limited database role. Render uses liveness to decide whether to route requests and the deployment verifier checks database readiness separately. The free plans are suitable for an assessment or personal demo.

[Runbook](runbook.md) · [Environment matrix](environment.md) · [Verified assumptions](verified-assumptions.md) · [Live smoke](live-smoke.md) · [Local verification](verification.md)
