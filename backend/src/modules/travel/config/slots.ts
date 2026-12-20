import type { ActivityProfile } from '../../activities/profile.schema.js';
export const slotIds = ['morning', 'afternoon', 'evening'] as const;
export const slotModes = ['outdoor', 'flexible', 'indoor', 'travel', 'passed'] as const;
export const slotHours = {
  morning: { from: 6, to: 12 },
  afternoon: { from: 12, to: 17 },
  evening: { from: 17, to: 21 },
};
export const limits = {
  outdoor: 65,
  flexible: 50,
  childrenOutdoor: 70,
  childrenFlexible: 55,
  rain: 5,
  mixedChance: 85,
  mixedRain: 2,
  gust: 55,
  heat: 41,
  cold: -10,
  visibility: 0.5,
  rainFlex: 30,
  rainIndoor: 60,
  heatFlex: 33,
  heatIndoor: 36,
  childrenHeat: 35,
  childrenGust: 40,
};
export const casual: ActivityProfile = {
  label: 'Light outdoor time',
  description: 'Walks, viewpoints and markets.',
  iconKey: 'Footprints',
  hours: { from: 6, to: 21 },
  daylight: 'preferred',
  darkPenalty: 10,
  defaultDurationHours: 1,
  temperature: [8, 16, 29, 36],
  weights: { rain: 0.4, temperature: 0.3, wind: 0.15, humidity: 0.15, uv: 0, visibility: 0 },
  gustCapKmh: 55,
  overrides: {},
  synonyms: [],
};
