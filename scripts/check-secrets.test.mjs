import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scanSecrets } from './check-secrets.mjs';

test('reports planted credentials as classes without returning values', () => {
  assert.deepEqual(scanSecrets('AIza' + 'x'.repeat(35)), ['Google API key']);
  assert.deepEqual(
    scanSecrets('postgresql://app:' + 'synthetic-password' + '@db.example.invalid/weatherwise'),
    ['PostgreSQL URL with password'],
  );
  assert.deepEqual(scanSecrets('-----BEGIN ' + 'PRIVATE KEY-----'), ['private key']);
});

test('permits credential placeholders and exact disposable loopback accounts', () => {
  assert.deepEqual(scanSecrets('postgresql://<USER>:<PASSWORD>@<DB>/weatherwise'), []);
  assert.deepEqual(scanSecrets('postgresql://test:test@127.0.0.1:5433/weatherwise_test'), []);
});
