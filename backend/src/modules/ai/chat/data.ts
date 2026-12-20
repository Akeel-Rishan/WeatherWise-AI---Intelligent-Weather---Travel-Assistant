import type { ToolMeta, ToolResult } from '../tools/types.js';

export type ToolExecution = { name: string; args: unknown; result: ToolResult; durationMs: number };
export function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : {};
}
export function rows(value: unknown) {
  return Array.isArray(value) ? value.map(object) : [];
}
export function number(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}
export function string(value: unknown) {
  return typeof value === 'string' && value ? value : undefined;
}
export function weatherUnit(meta: ToolMeta) {
  return meta.units?.temperature === '°F' ? ('fahrenheit' as const) : ('celsius' as const);
}
