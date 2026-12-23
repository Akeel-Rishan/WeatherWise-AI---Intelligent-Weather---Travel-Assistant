# Contributing

Run `npm run setup`, then `npm run dev`. Use a disposable database for integration tests. The [test strategy](docs/testing/strategy.md) explains fixture and live tiers.

- Run `npm run verify` and the closest integration tests before submitting a change.
- Run `npm run docs:generate` after changing contracts, scripts, env settings, or generated evidence.
- Use Conventional Commit messages such as `fix:`, `test:` or `docs:`. There is no required hook installer.
- Open a PR using the [repository template](.github/pull_request_template.md) and include test evidence.
- Add assistant tools through the [tool registry](docs/ai-architecture.md) and keep them read-only.
- Add activity scoring rules through the [scoring catalog](docs/activity-scoring.md) and rerun its deterministic tests.
