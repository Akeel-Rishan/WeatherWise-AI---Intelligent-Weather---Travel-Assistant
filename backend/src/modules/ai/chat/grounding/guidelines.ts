export const guidelines = {
  rainChance: 40,
  indoorChance: 70,
  rainMm: 1,
  uv: 6,
  highC: 32,
  feelsC: 35,
  gust: 40,
  lowC: 14,
} as const;

export function threshold(celsius: number, unit: 'celsius' | 'fahrenheit') {
  return unit === 'celsius' ? celsius : (celsius * 9) / 5 + 32;
}
export function guidelineFacts(unit: 'celsius' | 'fahrenheit') {
  const g = guidelines;
  return {
    temperature: [threshold(g.highC, unit), threshold(g.feelsC, unit), threshold(g.lowC, unit)],
    percent: [g.rainChance, g.indoorChance],
    speed: [g.gust],
    precipitation: [g.rainMm],
    uv: [g.uv],
    pressure: [],
    count: [],
    score: [],
  };
}
export const guidelinePrompt =
  'Judgment only: rain chance ≥ 40% or rain ≥ 1 mm suggests rain gear. At ≥ 70% consider an indoor option. UV ≥ 6 suggests sun protection. High ≥ 32°C or feels-like ≥ 35°C suggests early or late activity and hydration. Gusts ≥ 40 km/h call for caution. Low ≤ 14°C suggests layers. Convert thresholds only for private judgment in Fahrenheit. Never present a threshold as observed weather.';
