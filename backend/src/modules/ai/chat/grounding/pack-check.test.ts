import { expect, it } from 'vitest';
import { namedVenues, unlistedPacking } from './pack-check.js';
it.each([
  ['Pack a compact umbrella.', [], ['Compact umbrella']],
  ['Bring an umbrella.', ['Compact umbrella x1'], []],
  ['Carry sunscreen.', [], ['Sunscreen']],
  ['Take sun cream.', ['Sunscreen'], []],
  ['Pack a swimsuit.', [], ['Swimwear']],
  ['Pack a rain jacket.', ['Rain jacket or poncho'], []],
  ['Pack a poncho.', [], ['Rain jacket or poncho']],
  ['There is a windproof jacket.', [], []],
  ['Pack a warm jacket.', [], ['Warm jacket']],
  ['Bring a thermal base layer.', [], ['Thermal base layer']],
  ['Pack a power bank.', ['Portable power bank'], []],
  ['Pack a lens cloth.', [], ['Lens cloth']],
  ['Bring a reusable water bottle.', ['Reusable water bottle'], []],
  ['Bring hiking boots.', [], ['Hiking shoes or boots with good grip']],
  ['Pack a spare change of clothes for children.', [], ['Spare change of clothes for children']],
] as const)('checks packing in %s', (text, allowed, issues) =>
  expect(unlistedPacking(text, [...allowed])).toEqual(issues),
);
it.each([
  ['Visit Golden Valley Museum.', true],
  ['visit Blue Hill Café.', true],
  ['Go to Quiet Valley Hotel.', true],
  ['dine at Emerald Lake Bistro.', true],
  ['Take a walk around town.', false],
  ['Visit museums and galleries.', false],
  ['Visit Ella.', false],
  ['Visit Nuwara Eliya.', false],
  ['go to New Town Art Centre.', true],
  ['Visit scenic viewpoints and photo stops.', false],
  ['Take a bus on Monday.', false],
  ['tour of Royal Botanic Gardens.', true],
] as const)('checks venue statements in %s', (text, flag) =>
  expect(namedVenues(text, ['Ella', 'Nuwara Eliya']).length > 0).toBe(flag),
);
