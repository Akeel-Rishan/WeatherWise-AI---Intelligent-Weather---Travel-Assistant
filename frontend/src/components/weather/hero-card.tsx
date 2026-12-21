'use client';

import { ArrowDown, ArrowUp, type LucideIcon, MapPin, Umbrella, Wind } from 'lucide-react';
import type { ReactNode, Ref } from 'react';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { focusLocationSearch } from '@/lib/focus-location-search';
import { getCountryFlagEmoji, secondaryLabel } from '@/lib/format-location';
import {
  formatPercent,
  formatTemp,
  formatWeatherNumber,
  formatWind,
  missingWeatherValue,
} from '@/lib/format-weather';
import { cn } from '@/lib/utils';
import { getConditionTheme } from '@/lib/weather-icons';
import { getWeatherEffect } from '@/lib/weather-fx';
import type { Location } from '@/types/location';
import type { WeatherOverview } from '@/types/weather';

import { LastUpdated, RefreshWeatherButton } from './last-updated';
import { LocalClock } from './local-clock';
import { WeatherIcon } from './weather-icon';
import { WeatherEffects } from './weather-effects';
import { heroChipClass, WeatherHeroLayout } from './weather-layout';

function HeroChip({
  icon: Icon,
  label,
  children,
  explanation,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
  explanation?: string;
}) {
  const contents = (
    <>
      <Icon aria-hidden="true" className="size-4 shrink-0 text-brand-text" strokeWidth={1.75} />
      <span className="min-w-0">
        <span className="block text-xs leading-tight text-content-muted">{label}</span>
        <span className="block text-sm leading-tight font-semibold tabular-nums">{children}</span>
      </span>
    </>
  );
  return (
    <li className="min-w-0">
      {explanation ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" className={cn(heroChipClass, 'w-full text-left')}>
              {contents}
            </button>
          </TooltipTrigger>
          <TooltipContent>{explanation}</TooltipContent>
        </Tooltip>
      ) : (
        <div className={heroChipClass}>{contents}</div>
      )}
    </li>
  );
}

export function HeroCard({
  location,
  weather,
  isFetching = false,
  isPlaceholderData = false,
  hideSavedBadge = false,
  headingRef,
  onRefresh,
}: {
  location: Location;
  weather: WeatherOverview;
  isFetching?: boolean;
  isPlaceholderData?: boolean;
  hideSavedBadge?: boolean;
  headingRef?: Ref<HTMLHeadingElement>;
  onRefresh: () => void;
}) {
  const { current, daily, meta, location: forecastLocation } = weather;
  const unitSymbol = meta.units.temperature;
  const today = daily.find((day) => day.isToday);
  const flag = getCountryFlagEmoji(location.countryCode);
  const secondary = secondaryLabel(location);
  const temperature = formatWeatherNumber(current.temperature);
  const wind = formatWind(current.wind.speed, meta.units.wind);
  const windText =
    current.wind.directionCompass && current.wind.speed !== null
      ? `${wind} ${current.wind.directionCompass}`
      : wind;

  return (
    <WeatherHeroLayout
      aria-label="Current weather"
      aria-busy={isPlaceholderData}
      data-condition={current.condition.category}
      data-updating={isPlaceholderData}
      data-day={current.isDay ?? undefined}
      className={getConditionTheme(current.condition.category, current.isDay)}
      header={
        <>
          <span
            aria-hidden="true"
            className="mr-1 grid size-9 shrink-0 place-items-center rounded-xl border bg-card/70 text-base sm:size-10"
          >
            {flag ?? <MapPin className="size-4 text-brand-text" />}
          </span>
          <div className="min-w-0 flex-1">
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="truncate text-base leading-tight font-semibold sm:text-lg"
              title={location.displayName}
            >
              {location.name}
            </h2>
            {secondary && (
              <p
                className="line-clamp-2 text-xs text-content-muted sm:line-clamp-1"
                title={secondary}
              >
                {secondary}
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 rounded-xl px-2.5 text-xs text-content-muted sm:text-sm"
            onClick={focusLocationSearch}
          >
            Change
          </Button>
          <RefreshWeatherButton fetching={isFetching} onRefresh={onRefresh} />
        </>
      }
      reading={
        <>
          <LocalClock location={forecastLocation} />
          <p className="weather-reading mt-2 flex min-h-[4.5rem] items-start leading-[0.93] font-semibold tracking-[-0.075em] tabular-nums">
            <span className="sr-only">
              {formatTemp(current.temperature, { unitSymbol, withUnit: true })}
            </span>
            <span aria-hidden="true" className="text-[clamp(3.75rem,8vw,6.25rem)]">
              {temperature}
            </span>
            {temperature !== missingWeatherValue && (
              <sup
                aria-hidden="true"
                className="relative top-0 mt-1.5 ml-1.5 text-[clamp(1.25rem,3vw,2.25rem)] leading-none font-medium tracking-tight text-content-muted sm:mt-2.5"
              >
                {unitSymbol}
              </sup>
            )}
          </p>
          <p className="mt-1 text-sm text-content-muted">
            Feels like{' '}
            <span className="font-semibold text-foreground tabular-nums">
              {formatTemp(current.feelsLike, { unitSymbol, withUnit: true })}
            </span>
          </p>
        </>
      }
      condition={
        <div className="relative grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 lg:w-auto lg:max-w-full lg:gap-6">
          <div className="relative isolate grid place-items-center lg:p-3">
            <span
              aria-hidden="true"
              className="weather-orb absolute -z-10 size-[115%] rounded-full"
            />
            <WeatherIcon
              condition={current.condition}
              size="xl"
              className="text-[var(--weather-tint)]"
            />
          </div>
          <div className="min-w-0">
            <p className="text-lg leading-tight font-semibold sm:text-xl lg:text-2xl">
              {current.condition.label}
            </p>
            <p className="mt-1 max-w-48 text-xs leading-5 text-content-muted sm:text-sm">
              {current.condition.description}
            </p>
          </div>
        </div>
      }
      chips={
        <>
          <HeroChip icon={ArrowUp} label="High / Low">
            <span aria-hidden="true">H </span>
            {formatTemp(today?.temperatureMax, { unitSymbol, withUnit: true })}
            <span aria-hidden="true">
              {' '}
              · <ArrowDown className="inline size-3" /> L{' '}
            </span>
            {formatTemp(today?.temperatureMin, { unitSymbol, withUnit: true })}
          </HeroChip>
          <HeroChip
            icon={Umbrella}
            label="Rain chance"
            explanation="Chance of rain in the current hour"
          >
            {formatPercent(current.precipitationProbability)}
          </HeroChip>
          <HeroChip icon={Wind} label="Wind">
            {windText}
          </HeroChip>
        </>
      }
      footer={
        <>
          <LastUpdated meta={meta} hideSavedBadge={hideSavedBadge} />
          <WeatherEffects
            effect={getWeatherEffect({ ...current.condition, isDay: current.isDay })}
          />
        </>
      }
    />
  );
}
