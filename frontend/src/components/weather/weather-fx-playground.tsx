import { WeatherEffects } from './weather-effects';
import type { Intensity, WeatherEffectKind } from '@/lib/weather-fx';

const variants: WeatherEffectKind[] = [
  'clear-day',
  'clear-night',
  'cloudy',
  'fog',
  'rain',
  'snow',
  'storm',
];
const intensities: Intensity[] = [1, 2, 3];
const states = ['playing', 'paused', 'static'] as const;

export function WeatherFxPlayground() {
  return (
    <section aria-labelledby="weather-effects-states" className="grid min-w-0 gap-3">
      <h2 id="weather-effects-states" className="text-xl font-semibold">
        Weather effects
      </h2>
      {variants.map((kind) => (
        <details key={kind} className="min-w-0 rounded-xl border bg-card p-3">
          <summary className="min-h-11 cursor-pointer capitalize">
            {kind.replaceAll('-', ' ')}
          </summary>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {intensities.flatMap((intensity) =>
              states.map((preview) => (
                <div
                  key={intensity + preview}
                  className="weather-hero relative isolate min-h-24 overflow-hidden rounded-xl border bg-card p-3"
                >
                  <WeatherEffects effect={{ kind, intensity }} preview={preview} />
                  <p>
                    {preview} · intensity {intensity}
                  </p>
                </div>
              )),
            )}
          </div>
        </details>
      ))}
    </section>
  );
}
