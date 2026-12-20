import { expect, it } from 'vitest';
import { comparisonIntent } from './compare-intent.js';

const focus = { location: null, when: null, activity: null };
it.each([
  ['Compare Ella, Kandy and Nuwara Eliya', ['Ella', 'Kandy', 'Nuwara Eliya']],
  ['Kandy or Ella?', ['Kandy', 'Ella']],
  ['Ella vs Galle for the beach', ['Ella', 'Galle']],
  ['between Colombo and Galle', ['Colombo', 'Galle']],
  ['Is Kandy or Ella better for travelling?', ['Kandy', 'Ella']],
  ['Compare here and Galle', ['here', 'Galle']],
  ['Compare my location and Ella', ['my location', 'Ella']],
  ['Compare Colombo', ['Colombo']],
  ['compare', []],
  [
    'I want to travel this weekend. Compare Ella, Kandy and Nuwara Eliya for outdoor sightseeing.',
    ['Ella', 'Kandy', 'Nuwara Eliya'],
  ],
  ['Which is better between Auckland and Los Angeles?', ['Auckland', 'Los Angeles']],
  ['Colombo versus Galle tomorrow', ['Colombo', 'Galle']],
  ['Compare Ella and Kandy on Saturday', ['Ella', 'Kandy']],
  ['Compare Springfield and Kandy', ['Springfield', 'Kandy']],
  ['Compare Colombo and Kandy on 2090-05-10', ['Colombo', 'Kandy']],
])('extracts comparison places from %s', (message, places) =>
  expect(comparisonIntent(message, focus)?.places).toEqual(places),
);
it('carries the place set through comparison follow-ups', () => {
  const previous = {
    ...focus,
    comparisonPlaces: ['Ella', 'Kandy'],
    activity: 'hiking',
    when: 'this_weekend',
  };
  expect(comparisonIntent('What about Nuwara Eliya too?', previous)).toEqual({
    places: ['Ella', 'Kandy', 'Nuwara Eliya'],
    activity: 'hiking',
    when: 'this_weekend',
  });
  expect(comparisonIntent('What about cycling instead?', previous)).toEqual({
    places: ['Ella', 'Kandy'],
    activity: 'cycling',
    when: 'this_weekend',
  });
  expect(comparisonIntent('What should I pack?', previous)).toBeNull();
});
