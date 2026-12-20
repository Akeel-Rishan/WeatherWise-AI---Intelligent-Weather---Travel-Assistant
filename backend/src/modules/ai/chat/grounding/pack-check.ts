import { packingRules } from '../../../travel/config/packing-rules.js';
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const aliases: Record<string, string[]> = {
  umbrella: ['umbrella', 'umbrellas'],
  rain_jacket: ['rain jacket', 'poncho'],
  warm_jacket: ['warm jacket'],
  fleece: ['sweater', 'fleece'],
  sunscreen: ['sunscreen', 'sun cream'],
  water_bottle: ['water bottle'],
  swimwear: ['swimwear', 'swimsuit'],
  hiking_boots: ['hiking boots', 'hiking shoes'],
  helmet: ['cycling helmet', 'helmet'],
  trekking_poles: ['trekking poles'],
  power_bank: ['power bank'],
  phone_pouch: ['waterproof pouch'],
  thermal_base: ['thermal base layer'],
  daypack: ['daypack'],
  towel: ['beach towel'],
  lens_cloth: ['lens cloth'],
  camera_cover: ['camera rain cover'],
  dry_socks: ['spare dry socks'],
  sun_hat: ['sun hat'],
  repellent: ['insect repellent'],
};
const matches = (text: string, words: string) => (' ' + text + ' ').includes(' ' + words + ' ');
export function unlistedPacking(text: string, allowed: string[]) {
  const labels = allowed.map(normalize);
  const phrases = text
    .split(/[.!?](?=\s|$)|\n/)
    .filter((line) => /\b(?:pack|bring|carry|take|pack essentials|packing)\b/i.test(line));
  return [
    ...new Set(
      phrases.flatMap((line) => {
        const content = normalize(line);
        return packingRules.flatMap(({ id, label }) => {
          const known = [normalize(label), ...(aliases[id] ?? [])];
          return known.some((value) => matches(content, value)) &&
            !labels.some((item) => known.some((word) => matches(item, word)))
            ? [label]
            : [];
        });
      }),
    ),
  ];
}
const venueCue =
  /\b(?:[Vv]isit|[Gg]o to|[Dd]ine at|[Ss]tay at|[Tt]our of)\s+((?:[\p{Lu}][\p{L}’'-]+\s+){1,4}[\p{Lu}][\p{L}’'-]+)/gu;
const calendar =
  /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)\b/gi;
export function namedVenues(text: string, allowed: string[]) {
  const permitted = allowed.map(normalize);
  return [...text.matchAll(venueCue)].flatMap((match) => {
    const candidate = normalize(match[1].replace(calendar, '')).trim();
    if (candidate.split(' ').length < 2 || permitted.some((name) => matches(name, candidate)))
      return [];
    return [match[1]];
  });
}
