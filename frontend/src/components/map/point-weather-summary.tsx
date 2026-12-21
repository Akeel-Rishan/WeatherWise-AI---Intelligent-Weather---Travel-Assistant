'use client';

import { Check, Copy, History, MapPin } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

import { ErrorState } from '@/components/feedback/error-state';
import { Button } from '@/components/ui/button';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { SavedDataBadge } from '@/components/weather/last-updated';
import { WeatherIcon } from '@/components/weather/weather-icon';
import { useDelayedLoading } from '@/hooks/use-delayed-loading';
import type { MapPointDetails } from '@/hooks/use-map-point';
import { useNow } from '@/hooks/use-now';
import { useOnlineStatus } from '@/hooks/use-online-status';
import {
  formatCoordinates,
  getCountryFlagEmoji,
  locationToastName,
  secondaryLabel,
} from '@/lib/format-location';
import {
  formatPercent,
  formatPressure,
  formatTemp,
  formatVisibility,
  formatWeatherNumber,
  formatWind,
} from '@/lib/format-weather';
import { buildExplorerParams } from '@/lib/historical/search-params';
import { formatLocalTime, getNowInTimezone } from '@/lib/local-time';
import { copyCoordinates } from '@/lib/map/copy-coordinates';
import { cn } from '@/lib/utils';
import { useLocationStore } from '@/stores/location-store';
import type { WeatherOverview } from '@/types/weather';

function Readings({ data, full }: { data: WeatherOverview; full: boolean }) {
  const {
    current,
    daily,
    location,
    meta: { units },
  } = data;
  const now = useNow();
  const today = daily[0];
  const temp = (value: number | null | undefined) =>
    formatTemp(value, { unitSymbol: units.temperature, withUnit: true, precision: 1 });
  const wind = formatWind(current.wind.speed, units.wind);
  const items = [
    ['Feels like', temp(current.feelsLike)],
    ['Today’s high', temp(today?.temperatureMax)],
    ['Today’s low', temp(today?.temperatureMin)],
    ['Rain chance', formatPercent(current.precipitationProbability)],
    [
      'Wind',
      current.wind.speed !== null && current.wind.directionCompass
        ? `${wind} ${current.wind.directionCompass}`
        : wind,
    ],
    ['Humidity', formatPercent(current.humidity)],
    ...(full
      ? [
          ['UV index', formatWeatherNumber(current.uvIndex, 'auto')],
          ['Pressure', formatPressure(current.pressure)],
          ['Visibility', formatVisibility(current.visibilityKm)],
          ['Local time', formatLocalTime(getNowInTimezone(location.timezone, now).dateIso)],
          [
            'Elevation',
            location.elevation == null ? '—' : `${formatWeatherNumber(location.elevation)} m`,
          ],
        ]
      : []),
  ];
  return (
    <>
      <div className="flex min-h-12 items-center gap-2.5">
        <WeatherIcon
          condition={current.condition}
          size="lg"
          decorative
          className="text-weather-sunny"
        />
        <div className="min-w-0">
          <p
            data-map-reading="temperature"
            className="text-2xl leading-tight font-semibold tabular-nums"
          >
            {temp(current.temperature)}
          </p>
          <p className="text-xs font-medium text-content-muted">{current.condition.label}</p>
        </div>
      </div>
      <dl
        className={cn(
          'grid grid-cols-2 gap-x-2 gap-y-1.5 rounded-xl border bg-muted/45 p-2',
          full && 'p-3',
        )}
      >
        {items.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[0.6875rem] text-content-muted">{label}</dt>
            <dd className="text-xs font-semibold wrap-break-word tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

export function PointWeatherSummary({
  details,
  variant,
  onPromoted,
  title,
}: {
  details: MapPointDetails;
  variant: 'compact' | 'full';
  onPromoted?: () => void;
  title?: string;
}) {
  const { point, location, weather, reverse } = details;
  const online = useOnlineStatus();
  const skeleton = useDelayedLoading(online && weather.isLoading);
  if (!point || !location) return null;
  const full = variant === 'full';
  const coord = formatCoordinates(point.lat, point.lon);
  const flag = getCountryFlagEmoji(location.countryCode);
  const secondary = secondaryLabel(location);
  const data = weather.data;

  function promote() {
    if (!location) return;
    useLocationStore.getState().selectLocation(location);
    toast.success(`Location set to ${locationToastName(location)}`);
    onPromoted?.();
  }

  return (
    <div className="grid min-w-0 gap-2.5" data-map-summary={variant}>
      <div className={cn('flex min-h-14 min-w-0 items-start gap-2', !full && 'pr-7')}>
        <span
          className="grid size-8 shrink-0 place-items-center rounded-lg border bg-accent text-brand-text"
          aria-hidden="true"
        >
          {flag ?? <MapPin className="size-4" />}
        </span>
        <div className="min-w-0">
          <h3
            className={cn('truncate font-semibold', full ? 'text-base' : 'text-sm')}
            title={title ?? location.name}
          >
            {title ??
              (online && reverse.isLoading ? (
                <SkeletonBlock className="my-1 block h-3 w-24" />
              ) : (
                location.name
              ))}
          </h3>
          <p className="min-h-4 truncate text-xs text-content-muted" title={secondary || undefined}>
            {title && location.name !== 'Dropped pin' ? location.name : secondary}
          </p>
          <p className="text-xs text-content-muted tabular-nums">{coord}</p>
        </div>
      </div>
      {data ? (
        <Readings data={data} full={full} />
      ) : !online ? (
        <p className="rounded-lg bg-muted p-2 text-xs text-content-muted">
          Weather will load when you’re back online.
        </p>
      ) : weather.isError ? (
        <ErrorState
          error={weather.error}
          variant="compact"
          onRetry={() => void weather.refetch()}
          isRetrying={weather.isFetching}
        />
      ) : (
        <div
          aria-busy="true"
          role="group"
          aria-label="Loading point weather"
          className={cn('grid gap-2', !skeleton && 'invisible')}
        >
          <SkeletonBlock className="h-12 w-2/3" />
          <SkeletonBlock className={full ? 'h-58 w-full' : 'h-30 w-full'} />
        </div>
      )}
      {data?.meta.stale && (
        <div className="flex justify-start">
          <SavedDataBadge
            absolute={new Intl.DateTimeFormat('en', {
              dateStyle: 'medium',
              timeStyle: 'short',
            }).format(new Date(data.meta.fetchedAt))}
          />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <Button type="button" size="sm" className="min-h-10" onClick={promote}>
          <Check aria-hidden />
          Set as my location
        </Button>
        <Button asChild variant="ghost" size="sm" className="min-h-10">
          <Link href={`/history?${buildExplorerParams({ location })}`}>
            <History aria-hidden />
            Weather history
          </Link>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="min-h-10"
          onClick={() => {
            void copyCoordinates(coord).then(
              () => toast.success('Coordinates copied'),
              () => toast.error('Couldn’t copy coordinates', { description: coord }),
            );
          }}
        >
          <Copy aria-hidden />
          Copy coordinates
        </Button>
      </div>
    </div>
  );
}
