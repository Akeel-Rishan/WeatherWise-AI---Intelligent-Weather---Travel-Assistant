import type { ActivityPlan } from '@/types/activities';
import { formatHour } from '@/lib/planner/format';
import { suitability } from '@/lib/planner/labels';
import { SuitabilityBadge } from './score-gauge';

type Block = ActivityPlan['blocks'][number];
function scoreLabel(block: Block) {
  return block.score === null ? '—' : block.score + '%';
}
function explanation(block: Block) {
  return block.ineligibleReason ?? (block.reasons.map((reason) => reason.text).join('. ') || '—');
}
function ScoreBar({ block }: { block: Block }) {
  return (
    <div className="space-y-1.5">
      <span className="font-semibold tabular-nums">{scoreLabel(block)}</span>
      {block.score !== null && (
        <div
          aria-hidden="true"
          className="h-1.5 w-full min-w-18 overflow-hidden rounded-full bg-muted"
          data-suitability={suitability[block.label].tone}
        >
          <div
            className="h-full rounded-full [background:var(--score-color)]"
            style={{ width: block.score + '%' }}
          />
        </div>
      )}
    </div>
  );
}
export function BlocksTable({
  blocks,
  best,
}: {
  blocks: Block[];
  best: ActivityPlan['summary']['bestWindow'];
}) {
  const isBest = (block: Block) =>
    Boolean(best && block.eligible && block.start < best.end && block.end > best.start);
  const range = (block: Block) => formatHour(block.start) + ' – ' + formatHour(block.end);
  return (
    <section
      aria-label="Two-hour suitability"
      className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <h2 className="mb-3 text-lg font-semibold">Two-hour suitability</h2>
      <div className="relative hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Local time, suitability, recommendation and reasons</caption>
          <thead>
            <tr>
              {['Time', 'Suitability', 'Recommendation', 'Why'].map((column) => (
                <th key={column} scope="col" className="border-b px-3 py-2 font-semibold">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {blocks.map((block) => (
              <tr
                key={block.start}
                className={
                  isBest(block) ? 'bg-accent/50' : block.eligible ? '' : 'text-content-muted'
                }
              >
                <th scope="row" className="border-b px-3 py-2.5 font-medium whitespace-nowrap">
                  {range(block)}
                  {isBest(block) && (
                    <span className="block text-xs text-brand-text">Best window</span>
                  )}
                </th>
                <td className="border-b px-3 py-2.5">
                  <ScoreBar block={block} />
                </td>
                <td className="border-b px-3 py-2.5">
                  <SuitabilityBadge label={block.label} />
                </td>
                <td className="border-b px-3 py-2.5">{explanation(block)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="grid gap-2 md:hidden">
        {blocks.map((block) => (
          <li
            key={block.start}
            className={
              'grid gap-2 rounded-xl border p-3 text-sm ' +
              (isBest(block) ? 'border-primary/60 bg-accent/40' : '')
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">{range(block)}</span>
              <SuitabilityBadge label={block.label} />
            </div>
            {isBest(block) && <p className="text-xs font-medium text-brand-text">Best window</p>}
            <ScoreBar block={block} />
            <p className="text-xs text-content-muted">{explanation(block)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
