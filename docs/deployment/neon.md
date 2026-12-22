# Neon setup

1. Open Neon Console and choose **New project**. Select **Free**, name it weatherwise, and choose **AWS Asia Pacific (Singapore)**. Name the database weatherwise, or add it under **Branches → main → Databases → New database**. Keep the initial owner role for migrations.
2. Open **Connect**, select your owner and database, and turn **Connection pooling** off. Copy this direct connection privately to the GitHub production environment secret DIRECT_URL. Keep the provider’s SSL parameters. Use it to connect with an owner client for the initial setup.
3. In **SQL Editor** on the production branch, create a login without Neon’s administrative role. Run the following as the migration owner. Set the password in your administrative session, preferably with psql’s interactive command to keep it out of SQL history.

```sql
CREATE ROLE weatherwise_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
GRANT CONNECT ON DATABASE weatherwise TO weatherwise_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO weatherwise_app;
```

Run psql as the owner and use `\password weatherwise_app`. After the first migration, use **SQL Editor** as the owner to grant access to the saved-record table. Add grants for any new application objects in a future migration that needs them. The app role has no migration-table access.

```sql
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.saved_weather_records TO weatherwise_app;
GRANT USAGE ON TYPE public.temperature_unit TO weatherwise_app;
SELECT has_schema_privilege('weatherwise_app', 'public', 'CREATE') AS can_create_objects,
       has_database_privilege('weatherwise_app', 'weatherwise', 'CREATE') AS can_create_extensions,
       has_table_privilege('weatherwise_app', 'public._prisma_migrations', 'SELECT') AS can_read_migrations;
```

The three privilege checks should return false. Neon console-created roles may have broader memberships than the SQL-created login used here.

4. In **Connect**, select weatherwise_app and turn **Connection pooling** on. If the custom SQL role is unavailable in the chooser, take the pooled host from the Connect dialog and substitute the app role and its URI-encoded password privately. Set Render’s DATABASE_URL to that connection. Keep `sslmode=require` or stronger provider-supported verification.
5. Under **Branches → New branch**, choose the production branch as parent and create staging for rehearsal. Use staging’s direct owner connection in a local shell with `npm run db:migrate:deploy --prefix backend`. For schema comparison, from backend use `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` with staging DIRECT_URL. Verify the active branch and database before migration.
6. Free compute suspends after five minutes idle. Measure the first readiness request after suspend separately from Render wake. Neon Free instant restore holds up to six hours, also limited by change history. In a private PowerShell session with `DIRECT_URL` set, use `pg_dump --format=custom --file=weatherwise.dump "$env:DIRECT_URL"` for a portable backup. Secure the dump.
7. Rotate app credentials by changing the app role password interactively, updating Render DATABASE_URL and redeploying. Rotate owner credentials separately, update GitHub DIRECT_URL and validate with migration status against staging. For overlap during rotation, provision a second limited login and retire the prior one after cutover.

[Neon pooling](https://neon.com/docs/connect/connection-pooling) · [Neon regions](https://neon.com/docs/introduction/regions) · [Neon plan limits](https://neon.com/docs/introduction/plans)
