'use client';

import { useState } from 'react';
import { AboutPlayground } from '@/components/about/about-playground';
import { toast } from 'sonner';

import { AssistantStatePlayground } from '@/components/assistant/assistant-state-playground';
import { AiSummaryPlayground } from '@/components/weather/ai-summary-playground';
import { PlannerPlayground } from '@/components/planner/planner-playground';
import { ComparePlayground } from '@/components/compare/compare-playground';
import { TripPlayground } from '@/components/trip/trip-playground';
import { ErrorState, type ErrorStateVariant } from '@/components/feedback/error-state';
import { OfflineBanner } from '@/components/feedback/offline-banner';
import { BackendWarmupBanner } from '@/components/feedback/backend-warmup-banner';
import { SectionErrorBoundary } from '@/components/feedback/section-error-boundary';
import { StaleDataBanner } from '@/components/feedback/stale-data-banner';
import { showUnitSwitchFailure } from '@/components/feedback/unit-switch-toast';
import { ChartPanelSkeleton } from '@/components/forecast/chart-skeleton';
import { ForecastSection } from '@/components/forecast/forecast-section';
import { ExportPlayground } from '@/components/export/export-playground';
import { ForecastSkeleton } from '@/components/forecast/forecast-skeleton';
import { ExplorerResults } from '@/components/history/explorer-results';
import { ExplorerSkeleton } from '@/components/history/explorer-skeleton';
import { SavedHistoryPlayground } from '@/components/history/saved/saved-history-playground';
import { AppShell } from '@/components/layout/app-shell';
import { ResponsiveStressPlayground } from '@/components/layout/responsive-stress-playground';
import {
  LocationChipSkeleton,
  LocationRowsSkeleton,
} from '@/components/location/location-search-skeleton';
import { SelectedLocationBadge } from '@/components/location/selected-location-badge';
import { MapStatePlayground } from '@/components/map/map-state-playground';
import { Button } from '@/components/ui/button';
import { HeroCard } from '@/components/weather/hero-card';
import { SavedDataBadge } from '@/components/weather/last-updated';
import { StatsGrid } from '@/components/weather/stats-grid';
import { WeatherFxPlayground } from '@/components/weather/weather-fx-playground';
import { HeroSkeleton, StatsSkeleton } from '@/components/weather/weather-skeleton';
import { popularLocations } from '@/config/popular-locations';
import { errorView, type AppErrorView } from '@/lib/errors';
import { nullForecast, nullWeather } from '@/test/fixtures/weather/fixtures';
import {
  emptyHistory,
  missingHistory,
  preliminaryHistory,
} from '@/test/fixtures/historical/fixtures';
import { ApiError } from '@/types/api';

const kinds = [
  'offline',
  'network',
  'timeout',
  'rate-limited',
  'upstream',
  'validation',
  'not-found',
  'parse',
  'unknown',
] satisfies AppErrorView['kind'][];
const variants = ['card', 'inline', 'banner', 'compact'] satisfies ErrorStateVariant[];
const location = popularLocations[0];
const nullData = { ...nullForecast, current: nullWeather.current };

function CrashWidget() {
  const [crashed, setCrashed] = useState(false);
  if (crashed) throw new Error('Playground widget crash');
  return (
    <Button type="button" variant="outline" onClick={() => setCrashed(true)}>
      Crash this widget
    </Button>
  );
}

export function StatePlayground() {
  const [cooldown, setCooldown] = useState<number | null>(null);
  const [variant, setVariant] = useState<ErrorStateVariant>('card');
  return (
    <AppShell>
      <div className="grid min-w-0 grid-cols-1 gap-6">
        <BackendWarmupBanner preview={{ status: 'warming', since: 0 }} />
        <BackendWarmupBanner preview={{ status: 'failed', since: 0 }} />
        <header className="grid gap-3">
          <h1 className="text-2xl font-semibold">Frontend states</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-content-muted">
            <p>
              Breakpoint: <span className="sm:hidden">Mobile</span>
              <span className="hidden sm:inline lg:hidden">Tablet</span>
              <span className="hidden lg:inline">Desktop</span>
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                showUnitSwitchFailure('fahrenheit', 'celsius', () => toast.info('Retry requested'))
              }
            >
              Show unit-switch failure
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCooldown(Date.now() + 15_000)}
            >
              Start 15s cooldown
            </Button>
          </div>
        </header>
        <WeatherFxPlayground />
        <ResponsiveStressPlayground />
        <section className="grid min-w-0 gap-4" aria-labelledby="playground-loading">
          <h2 id="playground-loading" className="text-lg font-semibold">
            Skeletons
          </h2>
          <div className="grid gap-2" aria-busy="true">
            <HeroSkeleton />
          </div>
          <StatsSkeleton />
          <ForecastSkeleton title="Forecast loading" />
          <ChartPanelSkeleton />
          <LocationRowsSkeleton />
          <div className="flex flex-wrap items-center gap-2">
            <LocationChipSkeleton />
            <SelectedLocationBadge location={location} />
          </div>
        </section>
        <section className="grid min-w-0 gap-3" aria-labelledby="playground-errors">
          <h2 id="playground-errors" className="text-lg font-semibold">
            Errors and retry
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {variants.map((choice) => (
              <Button
                key={choice}
                type="button"
                variant={variant === choice ? 'default' : 'outline'}
                aria-pressed={variant === choice}
                className="capitalize"
                onClick={() => setVariant(choice)}
              >
                {choice}
              </Button>
            ))}
          </div>
          <div className="grid min-w-0 gap-2 md:grid-cols-2">
            {kinds.map((kind) => (
              <ErrorState
                key={kind}
                variant={variant}
                error={errorView(
                  kind,
                  kind === 'upstream' ? { requestId: 'weather-example-01' } : undefined,
                )}
                onRetry={() => toast.info('Retry requested')}
              />
            ))}
          </div>
          <ErrorState
            variant="compact"
            error={errorView('timeout')}
            isRetrying
            onRetry={() => undefined}
          />
          {cooldown && (
            <ErrorState
              variant="inline"
              error={errorView('rate-limited', {
                message: 'Please wait 15 seconds and try again.',
                retryAt: cooldown,
              })}
              onRetry={() => setCooldown(null)}
            />
          )}
          <OfflineBanner online={false} />
          <StaleDataBanner
            error={new ApiError({ code: 'UPSTREAM_ERROR', message: '' }, 503)}
            onRetry={() => toast.info('Retry requested')}
          />
          <div className="flex justify-start">
            <SavedDataBadge absolute="19 December at 11:00 AM" />
          </div>
          <SectionErrorBoundary label="the demo widget">
            <CrashWidget />
          </SectionErrorBoundary>
        </section>
        <section className="grid min-w-0 gap-4" aria-labelledby="playground-null">
          <h2 id="playground-null" className="text-lg font-semibold">
            Partial weather data
          </h2>
          <HeroCard weather={nullData} location={location} onRefresh={() => undefined} />
          <StatsGrid
            current={nullData.current}
            units={nullData.meta.units}
            timeZone={nullData.location.timezone}
          />
          <ForecastSection weather={nullData} location={location} />
        </section>
        <section className="grid min-w-0 gap-4" aria-labelledby="playground-history">
          <h2 id="playground-history" className="text-lg font-semibold">
            Historical Explorer
          </h2>
          <ExplorerSkeleton rows={10} />
          <ExplorerResults result={emptyHistory} location={location} saveDisabled />
          <ExplorerResults
            result={{
              ...missingHistory,
              stats: { ...missingHistory.stats, provisionalDays: 3 },
              daily: missingHistory.daily.map((row, index) => ({
                ...row,
                provisional: preliminaryHistory.daily[index].provisional,
              })),
            }}
            location={location}
            saveDisabled
          />
        </section>
        <SavedHistoryPlayground />
        <ExportPlayground />
        <MapStatePlayground />
        <AssistantStatePlayground />
        <AiSummaryPlayground />
        <PlannerPlayground />
        <ComparePlayground />
        <TripPlayground />
        <AboutPlayground />
      </div>
    </AppShell>
  );
}
