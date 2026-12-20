import { suitability } from '@/lib/planner/labels';
import type { ActivityBand } from '@/types/activities';

export function ScoreGauge({ score, label }: { score: number | null; label: ActivityBand }) {
  const band = suitability[label];
  return (
    <div
      role="img"
      aria-label={
        score === null
          ? 'Not enough data for a suitability score'
          : 'Suitability ' + score + ' out of 100, ' + band.text
      }
      data-suitability={band.tone}
      className="relative grid size-23 shrink-0 place-items-center"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        className="absolute inset-0 size-full -rotate-90"
      >
        <circle cx="50" cy="50" r="44" stroke="var(--border)" strokeWidth="7" fill="none" />
        <circle
          cx="50"
          cy="50"
          r="44"
          stroke="var(--score-color)"
          strokeWidth="7"
          fill="none"
          pathLength="100"
          strokeLinecap="round"
          strokeDasharray={(score ?? 0) + ' 100'}
          className="motion-safe:transition-[stroke-dasharray] motion-safe:duration-300"
        />
      </svg>
      <span className="text-2xl font-semibold tabular-nums" aria-hidden="true">
        {score ?? '—'}
      </span>
    </div>
  );
}
export function SuitabilityBadge({ label }: { label: ActivityBand }) {
  const { tone, text, icon: Icon } = suitability[label];
  return (
    <span
      data-suitability={tone}
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold [background:var(--score-surface)]"
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {text}
    </span>
  );
}
