import { expect, it } from 'vitest';
import { createScriptedMock, loadMockRules, scriptedMockFromEnv } from './scripted-mock.js';

it.each(['production', 'development'])(
  'ignores the script file and control origin in %s',
  (NODE_ENV) => {
    expect(
      scriptedMockFromEnv({
        NODE_ENV,
        LLM_MOCK_SCRIPT: 'missing-fixture.json',
        E2E_CONTROL_URL: 'https://example.invalid',
      }),
    ).toBeUndefined();
  },
);

it('rejects invalid script files and hard-coded measurements', () => {
  expect(() =>
    scriptedMockFromEnv({ NODE_ENV: 'test', LLM_MOCK_SCRIPT: 'missing-fixture.json' }),
  ).toThrow('Unable to load');
  expect(() => loadMockRules([{ id: 'sample', match: '.+', steps: [{ say: '29°C' }] }])).toThrow(
    'tool paths',
  );
});

it('renders a measured answer from the last actual tool result', async () => {
  const provider = createScriptedMock(
    loadMockRules([
      {
        id: 'rain',
        match: 'Weather in (.+)',
        steps: [
          { tool: 'getCurrentWeather', args: { location: { query: '{{match.1}}' } } },
          { say: 'Temperature is {{result.data.temperature}}{{result.meta.units.temperature}}.' },
        ],
      },
    ]),
  );
  const user = { role: 'user' as const, text: 'Weather in Colombo' };
  const step = await provider.generate({
    messages: [user],
    tools: [{ name: 'getCurrentWeather', description: 'Weather', parameters: {} }],
  });
  expect(step.toolCalls[0].args).toEqual({ location: { query: 'Colombo' } });
  await expect(
    provider.generate({
      messages: [
        user,
        {
          role: 'tool',
          name: 'getCurrentWeather',
          toolCallId: 'fixture-rain-0',
          result: { data: { temperature: 27.4 }, meta: { units: { temperature: '°C' } } },
        },
      ],
    }),
  ).resolves.toMatchObject({ text: 'Temperature is 27.4°C.' });
});
