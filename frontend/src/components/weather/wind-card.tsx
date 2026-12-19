import { Navigation, Wind } from 'lucide-react';

import { classifyWind } from '@/lib/classify';
import { formatWeatherNumber, formatWind } from '@/lib/format-weather';
import type { CurrentWeather, WeatherUnits } from '@/types/weather';

import { StatCard } from './stat-card';
import { statWideClass } from './weather-layout';

const directions = {
  N: 'north',
  NNE: 'north-northeast',
  NE: 'northeast',
  ENE: 'east-northeast',
  E: 'east',
  ESE: 'east-southeast',
  SE: 'southeast',
  SSE: 'south-southeast',
  S: 'south',
  SSW: 'south-southwest',
  SW: 'southwest',
  WSW: 'west-southwest',
  W: 'west',
  WNW: 'west-northwest',
  NW: 'northwest',
  NNW: 'north-northwest',
} as const;

function WindCompass({ wind, unit }: { wind: CurrentWeather['wind']; unit: WeatherUnits['wind'] }) {
  const { directionDegrees, directionCompass, speed } = wind;
  // The API gives the bearing the wind comes from. Rotate 180° for travel direction.
  const angle = directionDegrees === null ? null : (((directionDegrees + 180) % 360) + 360) % 360;
  const from = directionCompass
    ? `the ${directions[directionCompass]}`
    : directionDegrees === null
      ? null
      : `${directionDegrees} degrees`;
  const label = from
    ? `Wind from ${from}${speed === null ? '' : ` at ${formatWind(speed, unit)}`}`
    : 'Wind direction unavailable';
  return (
    <div
      role="img"
      aria-label={label}
      className="relative mt-0.5 grid size-12 shrink-0 place-items-center rounded-full border bg-muted text-[0.5rem] leading-none font-semibold text-content-muted sm:size-16 sm:text-[0.625rem]"
    >
      <span aria-hidden="true" className="absolute top-0.5">
        N
      </span>
      <span aria-hidden="true" className="absolute right-0.5">
        E
      </span>
      <span aria-hidden="true" className="absolute bottom-0.5">
        S
      </span>
      <span aria-hidden="true" className="absolute left-0.5">
        W
      </span>
      {angle === null ? (
        <span aria-hidden="true">·</span>
      ) : (
        <span
          aria-hidden="true"
          data-wind-bearing={angle}
          style={{ transform: `rotate(${angle}deg)` }}
          className="text-brand-text"
        >
          <Navigation className="size-4 -rotate-45 fill-current sm:size-5" strokeWidth={1.5} />
        </span>
      )}
    </div>
  );
}

export function WindCard({
  wind,
  unit,
}: {
  wind: CurrentWeather['wind'];
  unit: WeatherUnits['wind'];
}) {
  const caption = [wind.directionCompass, classifyWind(wind.speed)].filter(Boolean).join(' · ');
  return (
    <StatCard
      icon={Wind}
      label="Wind"
      value={formatWeatherNumber(wind.speed, 'auto')}
      unit={unit}
      caption={
        <>
          {caption && <p>{caption}</p>}
          {wind.gusts !== null && <p className="mt-0.5">Gusts {formatWind(wind.gusts, unit)}</p>}
        </>
      }
      aside={<WindCompass wind={wind} unit={unit} />}
      className={statWideClass}
      tooltip="Wind speed and gusts are measured 10 meters above the ground. The arrow shows the direction the air is moving."
    />
  );
}
