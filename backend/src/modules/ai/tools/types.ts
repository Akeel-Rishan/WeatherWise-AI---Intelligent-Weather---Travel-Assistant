import type { WeatherUnits, TemperatureUnit } from '../../weather/weather.types.js';
import type { sanitizeUntrustedText } from '../lib/sanitize.js';

export type DefaultLocation = {
  name: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  countryCode?: string;
};
type UntrustedText = ReturnType<typeof sanitizeUntrustedText>;
export type ResolvedLocationSummary = {
  name: UntrustedText;
  admin1: UntrustedText | null;
  country: UntrustedText | null;
  countryCode: string | null;
  latitude: number;
  longitude: number;
  timezone: string | null;
  displayName: UntrustedText;
};
export type ToolContext = {
  unit: TemperatureUnit;
  defaultLocation?: DefaultLocation;
  now: () => Date;
  signal?: AbortSignal;
  budget: { remaining: number };
  locale: 'en';
  savedRecordIds?: ReadonlySet<string>;
  locationChoice?: ResolvedLocationSummary;
};
export type ToolError = {
  code:
    | 'NEEDS_CLARIFICATION'
    | 'LOCATION_NOT_FOUND'
    | 'INVALID_ARGUMENTS'
    | 'DATE_OUT_OF_RANGE'
    | 'UPSTREAM_UNAVAILABLE'
    | 'NOT_FOUND'
    | 'TOOL_BUDGET_EXCEEDED'
    | 'TOOL_TIMEOUT'
    | 'OUTPUT_TOO_LARGE'
    | 'INTERNAL';
  message: string;
  retryable: boolean;
  candidates?: ResolvedLocationSummary[];
  ambiguousFor?: string;
  hint?: string;
  validRange?: { from: string; to: string };
};
export type ToolMeta = {
  sources: string[];
  fetchedAt?: string;
  cached?: boolean;
  stale?: boolean;
  timezone?: string;
  localDate?: string;
  localTime?: string;
  units?: WeatherUnits;
  location?: ResolvedLocationSummary;
};
export type ToolSuccess<T> = {
  ok: true;
  data: T;
  meta: ToolMeta;
  notes?: (string | UntrustedText)[];
};
export type ToolFailure = { ok: false; error: ToolError };
export type ToolResult<T = unknown> = ToolSuccess<T> | ToolFailure;

export function fail(
  code: ToolError['code'],
  message: string,
  detail: Partial<Omit<ToolError, 'code' | 'message'>> = {},
): ToolFailure {
  return { ok: false, error: { code, message, retryable: false, ...detail } };
}
