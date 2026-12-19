import { Gauge } from 'lucide-react';

import { classifyPressure } from '@/lib/classify';
import { formatWeatherNumber } from '@/lib/format-weather';
import type { WeatherUnits } from '@/types/weather';

import { StatCard } from './stat-card';

export function PressureCard({
  pressure,
  unit,
}: {
  pressure: number | null;
  unit: WeatherUnits['pressure'];
}) {
  const value = formatWeatherNumber(pressure);
  return (
    <StatCard
      icon={Gauge}
      label="Pressure"
      value={value}
      unit={unit}
      valueLabel={pressure === null ? undefined : `${value} hectopascals`}
      caption={classifyPressure(pressure)}
      tooltip="Air pressure adjusted to sea level, measured in hectopascals."
    />
  );
}
