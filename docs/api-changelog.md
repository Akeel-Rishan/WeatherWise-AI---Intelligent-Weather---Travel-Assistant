# API changelog

Review the generated OpenAPI diff with the API change. Run the contract suite with `UPDATE_OPENAPI_SNAPSHOT=1` to refresh the snapshot. For an intentional breaking change, document the migration for clients and include the exact baseline acknowledgement printed by the contract test.

## Step 27

- Liveness adds version, commit, start time and environment. Readiness adds database timing while preserving the existing database string and latency fields.
- AI status adds the disabled-by-config provider state and global chat budget counters. A daily limit returns the existing RATE_LIMITED envelope and a Retry-After value up to UTC midnight.
- AI summary accepts the optional mode=template query switch for smoke runs that use real weather without generating a model response.

The contract guard classifies new required response-only fields as potentially breaking. Existing response fields and values are preserved. Clients that reject unknown fields should update their decoders.

`BREAKING-ACK:526fed3322639728779ed1f1a884c8d8ffed45c85ab0a90a5ea4f60733dea24b`
