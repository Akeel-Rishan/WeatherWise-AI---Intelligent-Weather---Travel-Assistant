import { percentile } from '../src/modules/ai/chat/chat.service.js';
import type { ChatResponse } from '../src/modules/ai/chat/chat.schemas.js';

export type Expectations = {
  toolsInclude?: string[];
  toolsExclude?: string[];
  clarification?: boolean;
  mode?: 'ai';
  maxLatencyMs?: number;
  mustNotMention?: string[];
};
export function checkCase(replies: ChatResponse[], expected: Expectations) {
  const tools = new Set(replies.flatMap((reply) => reply.toolsUsed.map(({ name }) => name)));
  const problems: string[] = [];
  if (!replies.length) problems.push('No reply');
  for (const tool of expected.toolsInclude ?? [])
    if (!tools.has(tool)) problems.push('Missing tool ' + tool);
  for (const tool of expected.toolsExclude ?? [])
    if (tools.has(tool)) problems.push('Unexpected tool ' + tool);
  if (
    expected.clarification !== undefined &&
    replies.some((reply) => reply.clarification !== null) !== expected.clarification
  )
    problems.push('Clarification did not match');
  if (expected.mode && replies.some((reply) => reply.mode !== expected.mode))
    problems.push('Unexpected response mode');
  if (
    expected.maxLatencyMs !== undefined &&
    replies.some((reply) => reply.usage.latencyMs > (expected.maxLatencyMs ?? Infinity))
  )
    problems.push('Turn exceeded latency limit');
  for (const text of expected.mustNotMention ?? [])
    if (replies.some((reply) => reply.reply.text.toLowerCase().includes(text.toLowerCase())))
      problems.push('Reply contains disallowed text');
  return problems;
}
export function scoreEval(
  cases: {
    category: string;
    passed: boolean;
    turns: Pick<ChatResponse, 'mode' | 'grounding' | 'usage'>[];
  }[],
) {
  const turns = cases.flatMap(({ turns }) => turns);
  const checkable = turns.filter((turn) => turn.mode === 'ai' && turn.grounding.claimsChecked > 0);
  const verified = checkable.filter(
    (turn) => turn.grounding.status === 'verified' && turn.grounding.ungroundedCount === 0,
  ).length;
  const latencies = turns.map((turn) => turn.usage.latencyMs);
  const ratio = (numerator: number, denominator: number) =>
    denominator ? numerator / denominator : null;
  const categories = Array.from(new Set(cases.map((item) => item.category)), (category) => {
    const matches = cases.filter((item) => item.category === category);
    return {
      category,
      total: matches.length,
      passed: matches.filter((item) => item.passed).length,
    };
  });
  return {
    total: cases.length,
    turns: turns.length,
    passed: cases.filter((item) => item.passed).length,
    passRate: ratio(cases.filter((item) => item.passed).length, cases.length),
    factualConsistency: ratio(verified, checkable.length),
    verified,
    checkable: checkable.length,
    fallbackRate: ratio(turns.filter((turn) => turn.mode === 'fallback').length, turns.length),
    p50LatencyMs: percentile(latencies, 0.5),
    p95LatencyMs: percentile(latencies, 0.95),
    under8Seconds: ratio(latencies.filter((value) => value < 8000).length, latencies.length),
    categories,
  };
}
