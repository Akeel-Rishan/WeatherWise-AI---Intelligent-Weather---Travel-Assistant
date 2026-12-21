// Step 25 sections 3 and 11. Offline guard and disposable database validation.
import { expect, it } from 'vitest';
import { testDatabaseUrl } from '../helpers/db.js';

it('blocks public fetches without sending a request and clears the Gemini key', async () => {
  expect(process.env.GEMINI_API_KEY).toBeUndefined();
  await expect(fetch('https://example.com')).rejects.toMatchObject({
    cause: { code: 'UND_MOCK_ERR_MOCK_NOT_MATCHED' },
  });
});

it('requires a separate test database and refuses production', () => {
  const connection = 'postgresql://fixture:fixture@127.0.0.1:5433/weatherwise_test';
  expect(testDatabaseUrl({ DATABASE_URL_TEST: connection })).toBe(connection);
  expect(() => testDatabaseUrl({ DATABASE_URL_TEST: connection, NODE_ENV: 'production' })).toThrow(
    'disposable',
  );
  expect(() =>
    testDatabaseUrl({ DATABASE_URL_TEST: connection, DATABASE_URL: connection }),
  ).toThrow('separate');
  expect(() =>
    testDatabaseUrl({ DATABASE_URL_TEST: connection.replace('weatherwise_test', 'weatherwise') }),
  ).toThrow('disposable');
});
