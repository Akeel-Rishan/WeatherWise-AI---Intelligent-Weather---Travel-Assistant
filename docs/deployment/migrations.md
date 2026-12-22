# Migration policy

Use forward-only, backward-compatible migrations. The previously deployed API must work against the migrated schema for at least one release. Add nullable columns or new tables first, deploy compatible readers and writers, backfill in a bounded operation, and tighten constraints only after the old code has retired. Rename a column by adding its replacement, dual writing and backfilling before a later cleanup. Dropping fields still used by the old API, rewriting a large table inside a deploy, or requiring a value before a backfill can break the deployment.

1. Commit the migration directory and schema together. Review SQL and rehearse it on the Neon staging branch.
2. Set DIRECT_URL privately to the target owner endpoint. Run `npm run db:migrate:deploy --prefix backend`. The wrapper runs Prisma deploy and status, refuses a database name containing test without `--allow-test`, and reports errors without printing the connection string. Use `--allow-test` only on disposable test databases.
3. Deploy the compatible API after migration succeeds. Render runtime never migrates. Apply subsequent repairs by shipping another reviewed migration.

For a public shared-history demo, review and remove old records through the maintenance command. Start with `npm run db:maintenance --prefix backend -- purge --older-than-days 30`. Add `--tag '[smoke:'` to restrict by a literal note prefix and `--execute` to delete after typing **PURGE SAVED WEATHER**. With both filters set, the record must satisfy both. Explicit `--yes` is accepted only with CI=true and --execute. Keep owner access private.
