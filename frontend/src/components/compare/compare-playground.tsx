'use client';
import { toast } from 'sonner';
import { ComparisonCard } from '@/components/assistant/cards/comparison-card';
import { ErrorState } from '@/components/feedback/error-state';
import { ApiError } from '@/types/api';
import { chatCardSchema } from '@/types/chat';
import { compareResponse, type Comparison } from '@/types/compare';
import captured from '@/test/fixtures/weather/destination-comparison.json';
import { CompareEmptyState } from './compare-empty-state';
import { CompareSkeleton } from './compare-skeleton';
import { ComparisonTable } from './comparison-table';
import { RankingList } from './ranking-list';
import { WinnerCard } from './winner-card';

const live = compareResponse.parse(captured);
const tagged = (text: string) => ({ text, untrusted: true });
function strengthDemo(
  strength: 'clear' | 'slight' | 'tie',
  headline: string,
  margin: number,
): Comparison {
  return { ...live, winner: live.winner ? { ...live.winner, strength, headline, margin } : null };
}
const partial: Comparison = {
  ...live,
  meta: { ...live.meta, anyStale: true },
  destinations: live.destinations.map((d, i) =>
    i === 2
      ? {
          ...d,
          status: 'unavailable',
          rank: null,
          tripScore: null,
          label: 'insufficient_data',
          labelText: 'Not enough data',
          error: { code: 'UPSTREAM_ERROR', message: 'Weather data unavailable.' },
        }
      : { ...d, stale: i === 0 },
  ),
  ranking: live.ranking.slice(0, 2),
};
const chat = chatCardSchema.parse({
  type: 'comparison',
  title: 'Destination comparison',
  location: null,
  unit: live.unit,
  units: live.units,
  meta: {
    fetchedAt: live.meta.generatedAt,
    cached: true,
    stale: true,
    timezone: null,
    localDate: live.range.startDate,
  },
  data: {
    ...live,
    winner: live.winner ? { ...live.winner, name: tagged(live.winner.name) } : null,
    officialWarningsReminder: true,
    destinations: live.destinations.map((d) => ({
      ...d,
      name: tagged(d.name),
      avgTemp: d.metrics.temperature.avg,
      rainPeak: d.metrics.rainChance.peak,
      place: {
        ...d,
        name: tagged(d.name),
        displayName: tagged(d.name),
        admin1: d.admin1 ? tagged(d.admin1) : null,
        country: d.country ? tagged(d.country) : null,
      },
    })),
  },
});

export function ComparePlayground() {
  const retry = () => toast.info('Retry requested');
  return (
    <section className="grid min-w-0 gap-4" aria-labelledby="playground-comparison">
      <h2 id="playground-comparison" className="text-lg font-semibold">
        Destination comparison
      </h2>
      <CompareEmptyState />
      <CompareSkeleton />
      <WinnerCard
        data={strengthDemo('clear', 'Kandy ranks first for sightseeing over the next 3 days.', 8)}
      />
      <WinnerCard data={live} />
      <WinnerCard data={strengthDemo('tie', 'Kandy and Ella are too close to call.', 1)} />
      <WinnerCard data={partial} />
      <RankingList data={partial} onRetry={retry} />
      <ComparisonTable data={partial} />
      <ErrorState
        variant="card"
        error={new ApiError({ code: 'UPSTREAM_ERROR', message: 'Weather unavailable.' }, 502)}
        onRetry={retry}
      />
      <ErrorState
        variant="banner"
        error={
          new ApiError(
            {
              code: 'RATE_LIMITED',
              message: 'Please wait before retrying.',
              retryAfterSeconds: 10,
            },
            429,
          )
        }
        onRetry={retry}
      />
      {chat.type === 'comparison' && <ComparisonCard card={chat} />}
    </section>
  );
}
