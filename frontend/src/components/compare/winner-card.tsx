import { Award, Scale, TrendingUp, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { tripLink } from '@/lib/trip/search-params';
import type { Ref } from 'react';
import { ScoreGauge, SuitabilityBadge } from '@/components/planner/score-gauge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { SavedDataBadge } from '@/components/weather/last-updated';
import { getCountryFlagEmoji } from '@/lib/format-location';
import type { Comparison } from '@/types/compare';

export const strengthText = {
  clear: 'Clear winner',
  slight: 'Slight edge',
  tie: 'Too close to call',
};
const icons = { clear: Award, slight: TrendingUp, tie: Scale };
export function WinnerCard({
  data,
  heading,
}: {
  data: Comparison;
  heading?: Ref<HTMLHeadingElement>;
}) {
  const winner = data.winner;
  const leader = winner && data.destinations.find((d) => d.index === winner.index);
  const runner = data.destinations.find((d) => d.rank === 2);
  const tieTradeoff = runner && data.tradeoffs.find((t) => t.index === runner.index);
  const Icon = winner ? icons[winner.strength] : Award;
  return (
    <section
      role="group"
      aria-label="Comparison outcome"
      className="grid min-w-0 gap-4 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <h2
          ref={heading}
          tabIndex={-1}
          className="text-xl font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Comparison results
        </h2>
        {data.meta.anyStale && <SavedDataBadge absolute="the latest available forecast update" />}
      </div>
      {leader && winner ? (
        <>
          <div className="flex flex-wrap gap-5">
            {[leader, ...(winner.strength === 'tie' && runner ? [runner] : [])].map((place) => (
              <div key={place.index} className="flex min-w-0 flex-1 basis-40 items-center gap-3">
                <ScoreGauge score={place.tripScore} label={place.label} />
                <div className="min-w-0 space-y-2">
                  <p className="wrap-anywhere font-semibold">
                    {getCountryFlagEmoji(place.countryCode)} {place.name}
                  </p>
                  <SuitabilityBadge label={place.label} />
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="inline-flex items-center gap-2 rounded-full border bg-accent px-3 py-1.5 font-semibold">
              <Icon aria-hidden className="size-4" />
              {strengthText[winner.strength]}
            </span>
            <Tooltip>
              <TooltipTrigger asChild>
                <button type="button" className="min-h-11 text-content-muted">
                  Confidence {winner.confidence}
                </button>
              </TooltipTrigger>
              <TooltipContent>
                Confidence reflects both leading destinations and forecast coverage.
              </TooltipContent>
            </Tooltip>
          </div>
          <p className="wrap-anywhere leading-relaxed">{winner.headline}</p>
          {winner.reasons.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {winner.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          )}
          {winner.strength === 'tie' && tieTradeoff && (
            <p className="text-sm text-content-muted">{tieTradeoff.text}</p>
          )}
          <div>
            <Button asChild variant="outline" className="min-h-11 whitespace-normal">
              <Link
                href={tripLink(
                  {
                    latitude: leader.latitude,
                    longitude: leader.longitude,
                    name: leader.name,
                    admin1: leader.admin1 ?? undefined,
                    country: leader.country ?? undefined,
                    countryCode: leader.countryCode ?? undefined,
                  },
                  data.activity.id,
                  data.range.when ?? data.range.startDate + '..' + data.range.endDate,
                )}
              >
                Plan a trip to {leader.name}
              </Link>
            </Button>
          </div>
        </>
      ) : (
        <p>Not enough destinations to compare.</p>
      )}
      {data.destinations.some((d) => d.officialWarningsReminder) && (
        <p className="flex items-start gap-2 rounded-lg border bg-danger-surface p-3 text-sm text-danger-text">
          <ShieldAlert aria-hidden className="size-4 shrink-0" />
          Check official local weather warnings before travelling.
        </p>
      )}
      {data.horizonNote && <p className="text-sm text-content-muted">{data.horizonNote}</p>}
      {data.notes.map((note) => (
        <p key={note} className="text-sm text-content-muted">
          {note}
        </p>
      ))}
      <p className="text-xs text-content-muted">{data.disclaimer}</p>
    </section>
  );
}
