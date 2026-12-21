# Golden fixtures

Use `UPDATE_GOLDEN=1` with the unit project to regenerate deterministic trip plans and prompt digests. Review the JSON diff. Change the corresponding prompt version whenever its rendered text changes.

The scenario data comes from the synthetic weather generator in `scripts/trip-fixtures.ts`. The default instant is 19 December 2026 at 03:00 UTC.
