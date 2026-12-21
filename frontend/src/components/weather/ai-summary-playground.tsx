'use client';
import { AiSummaryCard } from './ai-summary-card';
import { AiSummarySkeleton } from './ai-summary-skeleton';
import { SummaryRetryRow } from './summary-retry-row';
import { summaryFixture } from '@/test/fixtures/weather/summary';

const reasons = [
  'disabled',
  'ai_unavailable',
  'ai_timeout',
  'ai_rate_limited',
  'ai_bad_response',
  'grounding_failed',
  'busy',
  'budget',
] as const;
export function AiSummaryPlayground() {
  return (
    <section aria-labelledby="ai-summary-playground" className="grid gap-3">
      <h2 id="ai-summary-playground" className="text-lg font-semibold">
        Weather summary states
      </h2>
      <AiSummarySkeleton />
      <AiSummaryCard data={summaryFixture} />
      <AiSummaryCard
        data={{
          ...summaryFixture,
          title: 'Saved weather summary',
          basis: { ...summaryFixture.basis, stale: true },
        }}
        updating
      />
      {reasons.map((reason) => (
        <div key={reason}>
          <p className="text-xs text-content-muted">{reason}</p>
          <AiSummaryCard
            data={{
              ...summaryFixture,
              title: 'Automatic summary · ' + reason.replaceAll('_', ' '),
              mode: 'template',
              degradedReason: reason,
              grounding: { status: 'not_applicable', claimsChecked: 0, ungroundedCount: 0 },
            }}
          />
        </div>
      ))}
      <SummaryRetryRow error={new Error('Network unavailable')} onRetry={() => undefined} />
      <p className="text-xs text-content-muted">
        The summary slot is hidden offline or during a weather upstream outage.
      </p>
    </section>
  );
}
