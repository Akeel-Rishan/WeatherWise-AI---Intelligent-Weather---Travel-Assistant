import { Sun } from 'lucide-react';

import { formatWeatherNumber } from '@/lib/format-weather';
import { cn } from '@/lib/utils';
import { type CurrentWeather, uvLevels } from '@/types/weather';

import { StatCard } from './stat-card';
import { statWideClass } from './weather-layout';

const segmentColors = [
  'bg-success-text',
  'bg-weather-sunny',
  'bg-weather-rain',
  'bg-danger-text',
  'bg-weather-storm',
];

export function UvCard({
  uvIndex,
  uvLevel,
  isDay,
}: Pick<CurrentWeather, 'uvIndex' | 'uvLevel' | 'isDay'>) {
  const active = uvLevel ? uvLevels.indexOf(uvLevel.level) : -1;
  const caption =
    isDay === false && uvIndex === 0
      ? [uvLevel?.label, 'No UV at night'].filter(Boolean).join(' · ')
      : uvLevel?.label;
  return (
    <StatCard
      icon={Sun}
      label="UV index"
      value={formatWeatherNumber(uvIndex, 1)}
      caption={caption}
      className={statWideClass}
      tooltip="The UV index indicates how strong the sun’s ultraviolet radiation is."
      visual={
        <div aria-hidden="true" className="grid grid-cols-5 gap-1 rounded-md">
          {uvLevels.map((level, index) => (
            <span
              key={level}
              data-uv-level={level}
              data-active={index === active}
              className={cn(
                'h-2 rounded-sm border',
                index === active ? segmentColors[index] : 'bg-secondary',
              )}
            />
          ))}
        </div>
      }
    />
  );
}
