import { Cloud, Droplets, Eye, Thermometer, Umbrella } from 'lucide-react';
import { memo } from 'react';

import {
  classifyCloudCover,
  classifyHumidity,
  classifyVisibility,
  describeFeelsLike,
} from '@/lib/classify';
import {
  formatPercent,
  formatPrecipitation,
  formatTemp,
  formatWeatherNumber,
} from '@/lib/format-weather';
import type { CurrentWeather, WeatherUnits } from '@/types/weather';

import { PressureCard } from './pressure-card';
import { StatCard } from './stat-card';
import { SunCard } from './sun-card';
import { UvCard } from './uv-card';
import { statsHeadingClass, WeatherGridLayout } from './weather-layout';
import { WindCard } from './wind-card';

export function MetricBar({ percent }: { percent: number | null }) {
  return (
    <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-secondary">
      {percent !== null && (
        <div
          className="h-full origin-left rounded-full bg-weather-rain/65 motion-safe:transition-transform motion-safe:duration-(--motion-fast)"
          style={{ transform: `scaleX(${percent / 100})` }}
        />
      )}
    </div>
  );
}

export const StatsGrid = memo(function StatsGrid({
  current,
  units,
  timeZone,
}: {
  current: CurrentWeather;
  units: WeatherUnits;
  timeZone: string;
}) {
  const {
    temperature,
    feelsLike,
    humidity,
    cloudCover,
    precipitation,
    precipitationProbability,
    pressure,
    visibilityKm,
  } = current;
  return (
    <section aria-labelledby="weather-details-heading">
      <h2 id="weather-details-heading" className={statsHeadingClass}>
        Weather details
      </h2>
      <WeatherGridLayout>
        <StatCard
          icon={Thermometer}
          label="Feels like"
          value={formatTemp(feelsLike, { unitSymbol: units.temperature, withUnit: true })}
          caption={describeFeelsLike(temperature, feelsLike, units.temperature)}
          tooltip="How warm it feels when humidity and wind are taken into account."
        />
        <StatCard
          icon={Droplets}
          label="Humidity"
          value={formatPercent(humidity)}
          valueLabel={humidity === null ? undefined : `${humidity} percent`}
          caption={classifyHumidity(humidity)}
          visual={<MetricBar percent={humidity} />}
          tooltip="How much moisture the air holds compared with the maximum it could hold at this temperature."
        />
        <WindCard wind={current.wind} unit={units.wind} />
        <StatCard
          icon={Umbrella}
          label="Rain probability"
          value={formatPercent(precipitationProbability)}
          valueLabel={
            precipitationProbability === null ? undefined : `${precipitationProbability} percent`
          }
          caption={
            <>
              {precipitationProbability === null && <p>Not available</p>}
              {precipitation !== null && (
                <p>{formatPrecipitation(precipitation, units.precipitation)} now</p>
              )}
            </>
          }
          tooltip="The chance of rain at your location during the current hour."
        />
        <UvCard uvIndex={current.uvIndex} uvLevel={current.uvLevel} isDay={current.isDay} />
        <PressureCard pressure={pressure} unit={units.pressure} />
        <StatCard
          icon={Eye}
          label="Visibility"
          value={formatWeatherNumber(visibilityKm, 1)}
          unit={units.visibility}
          caption={classifyVisibility(visibilityKm)}
          tooltip="How far you can see through the air under current conditions."
        />
        <StatCard
          icon={Cloud}
          label="Cloud cover"
          value={formatPercent(cloudCover)}
          valueLabel={cloudCover === null ? undefined : `${cloudCover} percent`}
          caption={classifyCloudCover(cloudCover)}
          visual={<MetricBar percent={cloudCover} />}
          tooltip="The percentage of the sky covered by clouds."
        />
        <SunCard
          sunrise={current.sunrise}
          sunset={current.sunset}
          daylightHours={current.daylightHours}
          timeZone={timeZone}
        />
      </WeatherGridLayout>
    </section>
  );
});
