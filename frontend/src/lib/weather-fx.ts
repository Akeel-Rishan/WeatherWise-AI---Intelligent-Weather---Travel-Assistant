import { getWeatherIconKey } from '@/lib/weather-icons';
import type { WeatherCondition } from '@/types/weather';

export type WeatherEffectKind =
  'clear-day' | 'clear-night' | 'cloudy' | 'rain' | 'snow' | 'fog' | 'storm';
export type Intensity = 1 | 2 | 3;
export type WeatherEffectsPreference = 'auto' | 'on' | 'off';
export type WeatherEffect = { kind: WeatherEffectKind; intensity: Intensity };

export function getWeatherEffect({
  category,
  isDay,
  severity,
  icon,
}: {
  category: WeatherCondition['category'] | 'mixed' | 'unknown';
  isDay: boolean | null;
  severity?: WeatherCondition['severity'];
  icon?: string;
}): WeatherEffect {
  const key = getWeatherIconKey(icon ?? 'unknown');
  const intensity = severity || undefined;
  if (
    key === 'sleet' ||
    key === 'freezing-rain' ||
    category === 'mixed' ||
    category === 'unknown'
  ) {
    return { kind: 'cloudy', intensity: 1 };
  }
  switch (category) {
    case 'clear':
      return { kind: isDay === false ? 'clear-night' : 'clear-day', intensity: 1 };
    case 'drizzle':
      return { kind: 'rain', intensity: 1 };
    case 'rain':
      return { kind: 'rain', intensity: key === 'heavy-rain' ? 3 : (intensity ?? 2) };
    case 'snow':
      return { kind: 'snow', intensity: key === 'heavy-snow' ? 3 : (intensity ?? 2) };
    case 'fog':
      return { kind: 'fog', intensity: intensity ?? 1 };
    case 'thunderstorm':
      return { kind: 'storm', intensity: intensity ?? 3 };
    case 'cloudy':
      return { kind: 'cloudy', intensity: intensity ?? 1 };
  }
}

export function getWeatherParticles({ kind, intensity }: WeatherEffect) {
  const count = {
    'clear-day': 1,
    'clear-night': 12,
    cloudy: 3,
    fog: 2,
    rain: [12, 18, 24][intensity - 1],
    snow: [10, 14, 18][intensity - 1],
    storm: [11, 17, 23][intensity - 1],
  }[kind];
  return Array.from({ length: count }, (_, index) => {
    const variance = ((index * 31 + 17) % 100) / 100;
    const duration = {
      'clear-day': 12,
      'clear-night': 4 + 5 * variance,
      cloudy: 70 + 40 * variance,
      fog: 35 + 20 * variance,
      rain: 1.8 - 0.9 * ((intensity - 1 + variance) / 3),
      storm: 1.7 - 0.8 * ((intensity - 1 + variance) / 3),
      snow: 9 + 7 * variance,
    }[kind];
    return {
      index,
      x: (index * 67 + 13) % 100,
      y: (index * 47 + 9) % 100,
      duration,
      delay: -duration * variance,
      size: 0.65 + variance * 0.7,
    };
  });
}

export function getPlaybackState({
  preference,
  reducedMotion,
  saveData,
  visible,
  intersecting,
  userPaused,
}: {
  preference: WeatherEffectsPreference;
  reducedMotion: boolean;
  saveData: boolean;
  visible: boolean;
  intersecting: boolean;
  userPaused: boolean;
}) {
  if (preference === 'off' || reducedMotion || (preference === 'auto' && saveData)) return 'static';
  return visible && intersecting && !userPaused ? 'playing' : 'paused';
}
