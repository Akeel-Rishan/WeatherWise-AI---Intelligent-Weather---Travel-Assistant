import { expect, it } from 'vitest';
import {
  liveOrigin,
  recordsForTag,
  responseValidator,
  smokeTable,
} from '../../scripts/live-smoke-helpers.js';

it('allows only hosted HTTPS origins or an explicitly local target', () => {
  expect(liveOrigin('https://api.example.invalid/')).toBe('https://api.example.invalid');
  expect(liveOrigin('http://127.0.0.1:4000', true)).toBe('http://127.0.0.1:4000');
  expect(() => liveOrigin('http://127.0.0.1:4000')).toThrow();
  expect(() => liveOrigin('https://api.example.invalid/api')).toThrow();
});

it('checks the deployment schema and escapes report cells', () => {
  const validate = responseValidator(
    {
      openapi: '3.1.0',
      components: {},
      paths: {
        '/example': {
          get: {
            responses: {
              '200': {
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      properties: { score: { type: 'number' } },
                      required: ['score'],
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/example',
  );
  expect(validate({ score: 2 })).toBe(true);
  expect(validate({ score: 'two' })).toBe(false);
  expect(smokeTable([{ check: 'Status', result: 'A | B', ms: 10 }])).toContain('A \\| B');
});

it('cleans up only records with the unique smoke prefix', () => {
  const id = '430ad116-533b-42aa-9361-aa104be6760b';
  const different = '430ad116-533b-42aa-9361-aa104be6760c';
  expect(
    recordsForTag(
      {
        data: {
          items: [
            { id, notes: '[smoke:fixture] checked' },
            { id: different, notes: 'keep [smoke:fixture]' },
          ],
        },
      },
      '[smoke:fixture]',
    ),
  ).toEqual([id]);
});
