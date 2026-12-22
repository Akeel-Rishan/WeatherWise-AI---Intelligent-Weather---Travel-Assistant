import { guidelines as g, threshold } from '../grounding/guidelines.js';

type WeatherAdvice = {
  rainChanceMax?: number | null;
  rainTotalMm?: number | null;
  high?: number | null;
  feelsLikeHigh?: number | null;
  low?: number | null;
  uvMax?: number | null;
  gustMax?: number | null;
  fog?: boolean;
  unit: 'celsius' | 'fahrenheit';
};
export const adviceCopy = {
  heat: 'Plan outdoor activity early or late in the day and drink water.',
  sun: 'Use sun protection.',
  layers: 'Pack a light layer.',
} as const;

type AdviceItem = {
  id: string;
  kind: 'safety' | 'umbrella' | 'sun' | 'heat' | 'layers';
  text: string;
};

export function buildAdviceItems(input: WeatherAdvice): AdviceItem[] {
  const advice: AdviceItem[] = [];
  const add = (kind: AdviceItem['kind'], text: string, id: string = kind) => {
    advice.push({ id, kind, text });
  };
  if ((input.gustMax ?? 0) >= g.gust)
    add(
      'safety',
      'Be careful outdoors and check official local weather warnings for strong gusts.',
    );
  else if (input.fog)
    add('safety', 'Check official local weather warnings and road conditions for fog.');
  if ((input.rainChanceMax ?? 0) >= g.rainChance || (input.rainTotalMm ?? 0) >= g.rainMm)
    add('umbrella', 'Carry an umbrella or rain jacket.');
  if ((input.rainChanceMax ?? 0) >= g.indoorChance)
    add('umbrella', 'Consider an indoor alternative.', 'indoor');
  if (
    (input.high ?? -Infinity) >= threshold(g.highC, input.unit) ||
    (input.feelsLikeHigh ?? -Infinity) >= threshold(g.feelsC, input.unit)
  )
    add('heat', adviceCopy.heat);
  if ((input.uvMax ?? 0) >= g.uv) add('sun', adviceCopy.sun);
  if ((input.low ?? Infinity) <= threshold(g.lowC, input.unit)) add('layers', adviceCopy.layers);
  return advice.slice(0, 3);
}

export function buildAdvice(input: WeatherAdvice) {
  return buildAdviceItems(input).map((item) => item.text);
}
