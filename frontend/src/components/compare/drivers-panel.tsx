import type { Comparison } from '@/types/compare';
export function DriversPanel({ data }: { data: Comparison }) {
  const winner = data.winner;
  return (
    <section
      aria-label="Ranking explanation"
      className="min-w-0 space-y-3 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <details open className="space-y-3">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">
          Why {winner?.name ?? 'the leader'} ranks first
        </summary>
        {data.winnerVs.map((pair) => (
          <div key={pair.index} className="space-y-1 rounded-lg border p-3 text-sm">
            <p className="font-medium">
              Compared with {data.destinations.find((d) => d.index === pair.index)?.name}
            </p>
            {pair.reasons.length ? (
              <ul className="list-disc space-y-1 pl-5">
                {pair.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            ) : (
              <p className="text-content-muted">No single factor explains the difference.</p>
            )}
          </div>
        ))}
        {data.tradeoffs.length > 0 && (
          <div>
            <h3 className="font-semibold">Trade-offs</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {data.tradeoffs.map((item) => (
                <li key={item.index}>{item.text}</li>
              ))}
            </ul>
          </div>
        )}
      </details>
      <details className="space-y-2 border-t">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">
          How scores work
        </summary>
        <p className="text-sm">{data.rules.formula}</p>
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {data.rules.weights.map((weight) => (
            <li key={weight.factor}>
              {weight.label} · {Math.round(weight.weight * 100)}%
            </li>
          ))}
        </ul>
        <p className="text-xs text-content-muted">Rules version {data.rules.rulesVersion}</p>
      </details>
    </section>
  );
}
