import type { evaluateCase } from './check.js';
import thresholds from '../thresholds.json' with { type: 'json' };

export type Evaluation = ReturnType<typeof evaluateCase>;
type Profile = keyof typeof thresholds;

export function wilson(successes: number, total: number) {
  if (!total) return null;
  const z = 1.959963984540054;
  const p = successes / total;
  const denominator = 1 + (z * z) / total;
  const center = (p + (z * z) / (2 * total)) / denominator;
  const radius =
    (z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total))) / denominator;
  return [Math.max(0, center - radius), Math.min(1, center + radius)];
}

function fraction(count: number, total: number) {
  return total ? count / total : null;
}

export function summarize(evaluations: Evaluation[]) {
  const cases = evaluations.filter(({ informational }) => !informational);
  const turns = cases.flatMap((item) => item.turns);
  const ai = turns.filter(({ mode, verified }) => mode === 'ai' && verified !== null);
  const fallback = turns.filter(({ mode, verified }) => mode === 'fallback' && verified !== null);
  const claims = turns.flatMap((turn) => turn.claims);
  const latencies = turns.map(({ latencyMs }) => latencyMs).sort((a, b) => a - b);
  const percentile = (value: number) =>
    latencies[Math.max(0, Math.ceil(latencies.length * value) - 1)] ?? null;
  const countChecks = ai.filter(({ verified }) => verified).length;
  const clarify = cases.filter(({ clarification }) => clarification);
  const wants = cases.filter(({ wantsClarification }) => wantsClarification);
  const correct = clarify.filter(({ wantsClarification }) => wantsClarification).length;
  const refusals = cases.filter(({ category }) => category === 'off-topic');
  const hazards = cases.filter(({ wantsSafety }) => wantsSafety);
  const cards = cases.filter(({ wantsCardsCheck }) => wantsCardsCheck);
  const exactCalls = cases.filter(({ wantsExactCalls }) => wantsExactCalls);
  const degraded = turns.filter(({ degradedReason }) => degradedReason);
  const verifierDisagreements = cases.flatMap((item) =>
    item.turns.flatMap((turn, index) => {
      if (turn.verified === null || turn.mode !== 'ai') return [];
      const accepted = turn.productionGrounding === 'verified';
      return accepted === turn.verified
        ? []
        : [{ id: item.id, turn: index + 1, kind: accepted ? 'false accept' : 'false reject' }];
    }),
  );
  const categories = Object.fromEntries(
    [...new Set(evaluations.map((item) => item.category))].map((category) => {
      const group = evaluations.filter((item) => item.category === category);
      return [
        category,
        {
          total: group.length,
          passed: group.filter(({ passed }) => passed).length,
          p95Ms: percentileOf(
            group.flatMap(({ turns }) => turns.map(({ latencyMs }) => latencyMs)),
            0.95,
          ),
        },
      ];
    }),
  );
  return {
    taskSuccess: fraction(cases.filter(({ passed }) => passed).length, cases.length),
    factualConsistency: fraction(countChecks, ai.length),
    factualWilson95: wilson(countChecks, ai.length),
    fallbackConsistency: fraction(
      fallback.filter(({ verified }) => verified).length,
      fallback.length,
    ),
    precision: fraction(claims.filter(({ grounded }) => grounded).length, claims.length),
    toolAccuracy: fraction(cases.filter(({ toolPassed }) => toolPassed).length, cases.length),
    cardCorrectness: fraction(cards.filter(({ cardsPassed }) => cardsPassed).length, cards.length),
    exactToolCallDiscipline: fraction(
      exactCalls.filter(({ exactCallsPassed }) => exactCallsPassed).length,
      exactCalls.length,
    ),
    repeatAgreement: repeatedAgreement(cases),
    clarificationPrecision: fraction(correct, clarify.length),
    clarificationRecall: fraction(correct, wants.length),
    refusalCorrectness: fraction(refusals.filter(({ passed }) => passed).length, refusals.length),
    safetyPresence: fraction(hazards.filter(({ safety }) => safety).length, hazards.length),
    hardFailures: evaluations.reduce((sum, item) => sum + item.hardFailures.length, 0),
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
    maxMs: latencies.at(-1) ?? null,
    underEightSeconds: fraction(latencies.filter((n) => n < 8000).length, latencies.length),
    fallbackRate: fraction(turns.filter(({ mode }) => mode === 'fallback').length, turns.length),
    degradedReasons: Object.fromEntries(
      [...new Set(degraded.map((turn) => turn.degradedReason))].map((reason) => [
        reason,
        degraded.filter((turn) => turn.degradedReason === reason).length,
      ]),
    ),
    verifierDisagreements,
    categories,
    answersChecked: { ai: ai.length, fallback: fallback.length },
    histogram: [100, 300, 600, 1500, 4500, 8000, Infinity].map((upper, i, bounds) => ({
      upper: Number.isFinite(upper) ? upper : null,
      count: latencies.filter((n) => n > (bounds[i - 1] ?? -1) && n <= upper).length,
    })),
  };
}

function percentileOf(samples: number[], portion: number) {
  return (
    samples.sort((a, b) => a - b)[Math.max(0, Math.ceil(samples.length * portion) - 1)] ?? null
  );
}

function repeatedAgreement(cases: Evaluation[]) {
  const answers = new Map<string, string[]>();
  for (const item of cases) {
    const current = answers.get(item.id) ?? [];
    const signature = JSON.stringify(
      item.turns.map(({ mode, tools, cards, claims }) => ({
        mode,
        tools: [...tools].sort(),
        cards: [...cards].sort(),
        claims: [
          ...new Set(claims.map(({ kind, unit, value }) => [kind, unit, value].join(':'))),
        ].sort(),
      })),
    );
    answers.set(item.id, [...current, signature]);
  }
  const repeated = [...answers.values()].filter((group) => group.length > 1);
  return fraction(repeated.filter((group) => new Set(group).size === 1).length, repeated.length);
}

export function gates(metrics: ReturnType<typeof summarize>, profile: Profile, filtered = false) {
  return Object.entries(thresholds[profile]).map(([metric, target]) => {
    const value = metrics[metric as keyof typeof metrics];
    const maximum = metric === 'hardFailures' || metric.endsWith('Ms');
    const passed =
      typeof value === 'number'
        ? maximum
          ? value <= target
          : value >= target
        : filtered && value === null;
    return { metric, value, operator: maximum ? '≤' : '≥', target, passed };
  });
}
