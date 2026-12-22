# Supabase Postgres variant

1. Open Supabase **New project**, choose the region nearest Render, and create a database password privately.
2. Select **Connect**. For the long-running API, use the **Session pooler** address on port 5432, or a direct connection when IPv6 is available. Use the limited app role for Render DATABASE_URL. Match the dashboard’s username format for the pooler.
3. Use the direct owner endpoint for GitHub DIRECT_URL. If the runner cannot reach IPv6, use the shared **Session pooler**, port 5432, with the owner. Prisma migrations need stable session semantics. Avoid transaction-mode port 6543 for direct administration.
4. Keep SSL settings from the provider and configure `sslmode=require` or certificate verification. Rehearse migrations on a disposable database and then use the same GitHub pipeline. No source change is needed.
5. Free projects can pause after seven days of low activity. Open the project in Supabase Studio and restore it before checking readiness again.

[Supabase connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres) · [Free project pausing](https://supabase.com/docs/guides/platform/free-project-pausing)
