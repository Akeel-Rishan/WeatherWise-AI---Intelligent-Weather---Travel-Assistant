import { cn } from '@/lib/utils';
import { getWeatherIconKey, weatherIcons } from '@/lib/weather-icons';
import type { WeatherCondition } from '@/types/weather';

const sizes = {
  sm: 'size-4',
  md: 'size-6',
  lg: 'size-10',
  xl: 'size-16 sm:size-20 lg:size-[clamp(6rem,10vw,9rem)]',
};

export function WeatherIcon({
  condition,
  size = 'md',
  decorative = false,
  className,
}: {
  condition: WeatherCondition;
  size?: keyof typeof sizes;
  decorative?: boolean;
  className?: string;
}) {
  const Icon = weatherIcons[getWeatherIconKey(condition.icon)];
  return (
    <span
      className={cn('inline-grid shrink-0 place-items-center', sizes[size], className)}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : condition.label}
      aria-hidden={decorative || undefined}
    >
      <Icon aria-hidden="true" className="size-full" strokeWidth={1.35} />
    </span>
  );
}
