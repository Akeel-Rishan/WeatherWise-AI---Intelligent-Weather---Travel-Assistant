import type { ToolCall, ToolDeclaration } from '../llm/types.js';
import { activityDayAndHours, activityDayPart } from '../lib/activity-time.js';
import {
  fail,
  type ResolvedLocationSummary,
  type ToolContext,
  type ToolResult,
} from '../tools/types.js';
import { untilAbort } from './abort.js';
import { labelFor, placeKey } from './cards.js';
import { resolvedLocation, type ChatEvent } from './chat.schemas.js';
import { object, rows, string, type ToolExecution } from './data.js';

export type ChatTools = {
  list(): ToolDeclaration[];
  execute(name: string, args: unknown, ctx: ToolContext): Promise<ToolResult>;
};
function canonical(value: unknown) {
  return JSON.stringify(value, (_key, value: unknown) =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : value,
  );
}
const idPattern = /\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi;
export function createToolRunner({
  tools,
  context,
  choice,
  authorized,
  message,
  comparisonFollowUp,
  tripFollowUp,
  emit,
}: {
  tools: ChatTools;
  context: ToolContext;
  choice?: ResolvedLocationSummary;
  authorized: ResolvedLocationSummary[];
  message: string;
  comparisonFollowUp?: { places: string[]; activity: string; when: string };
  tripFollowUp?: {
    when: string;
    location: { latitude: number; longitude: number; name: string };
    tripType?: string;
    activities?: string[];
    preferences?: string[];
    includeTravelDays?: boolean;
  };
  emit: (event: ChatEvent) => void;
}) {
  const ids = new Set((message.match(idPattern) ?? []).map((id) => id.toLowerCase()));
  const dayPart = activityDayPart(message);
  const cache = new Map<string, Promise<ToolExecution>>();
  const allowed = new Set(tools.list().map(({ name }) => name));
  const points = new Set(authorized.map(placeKey));
  const authorizedLocations = new Map(authorized.map((place) => [placeKey(place), place]));
  const entries: ToolExecution[] = [];
  let slots = context.budget.remaining;
  let totalMs = 0;
  let activeCalls = 0;
  let activeSince = 0;
  function remember(result: ToolResult) {
    if (!result.ok) return;
    const data = object(result.data);
    const loc =
      result.meta.location ??
      (data.status === 'resolved' ? resolvedLocation.safeParse(data.location).data : undefined);
    if (loc) {
      points.add(placeKey(loc));
      authorizedLocations.set(placeKey(loc), loc);
    }
    for (const record of [...rows(data.records), object(data.record)]) {
      const id = string(record.id);
      if (id && id.match(idPattern)?.[0] === id) ids.add(id.toLowerCase());
    }
  }
  function prepare(name: string, raw: unknown) {
    const args = object(raw),
      location = object(args.location),
      input = string(location.query);
    if (name === 'compareDestinations' && comparisonFollowUp)
      return { ...args, ...comparisonFollowUp };
    if (name === 'generateTravelRecommendations' && tripFollowUp)
      return { ...args, ...tripFollowUp };
    if (
      choice &&
      input &&
      [choice.name.text, choice.displayName.text].some(
        (label) => label.toLowerCase() === input.toLowerCase(),
      )
    ) {
      return {
        ...args,
        location: {
          latitude: choice.latitude,
          longitude: choice.longitude,
          name: choice.name.text,
        },
      };
    }
    if (
      allowed.has(name) &&
      typeof location.latitude === 'number' &&
      typeof location.longitude === 'number'
    ) {
      const confirmed = authorizedLocations.get(
        placeKey({ latitude: location.latitude, longitude: location.longitude }),
      );
      if (confirmed) return { ...args, location: { ...location, name: confirmed.name.text } };
    }
    if (name === 'getSavedWeather' && typeof args.id === 'string')
      return { ...args, id: args.id.toLowerCase() };
    return raw;
  }

  function execute(name: string, raw: unknown, signal: AbortSignal) {
    signal.throwIfAborted();
    const prepared = prepare(name, raw);
    const activityArgs = object(prepared);
    const when = activityArgs.when;
    const args =
      name === 'calculateActivityScore' &&
      dayPart &&
      (when === undefined || typeof when === 'string')
        ? { ...activityArgs, when: activityDayAndHours(when ?? 'today').date + ' ' + dayPart }
        : prepared;
    const key = name + '|' + canonical(args);
    const previous = cache.get(key);
    if (previous) return untilAbort(() => previous, signal);
    if (slots <= 0 || context.budget.remaining <= 0)
      return Promise.resolve({
        name,
        args,
        result: fail(
          'TOOL_BUDGET_EXCEEDED',
          'No tool budget remaining. Answer with available data.',
        ),
        durationMs: 0,
      });
    slots--;
    const label = labelFor(name);
    const exposed = allowed.has(name) ? name : 'unknown';
    const started = performance.now();
    if (activeCalls++ === 0) activeSince = started;
    const index = entries.length;
    const pending: ToolExecution = {
      name,
      args,
      result: fail('TOOL_TIMEOUT', 'Tool lookup did not complete.'),
      durationMs: 0,
    };
    entries.push(pending);
    emit({ type: 'status', data: { phase: 'tool_start', label, tool: exposed } });
    const task = untilAbort(async () => {
      const loc = object(object(args).location);
      const lat = loc.latitude,
        lon = loc.longitude;
      if (!allowed.has(name)) return fail('INVALID_ARGUMENTS', 'Unknown tool.');
      if (
        typeof lat === 'number' &&
        typeof lon === 'number' &&
        !points.has(placeKey({ latitude: lat, longitude: lon }))
      ) {
        return fail(
          'INVALID_ARGUMENTS',
          'Use a place name or a coordinate pair returned by a location lookup.',
        );
      }
      return tools.execute(name, args, { ...context, signal, savedRecordIds: ids });
    }, signal)
      .then((result) => {
        signal.throwIfAborted();
        remember(result);
        const durationMs = Math.round(performance.now() - started);
        const completed = { ...pending, result, durationMs };
        entries[index] = completed;
        emit({ type: 'status', data: { phase: 'tool_end', label, tool: exposed, ok: result.ok } });
        return completed;
      })
      .catch((error: unknown) => {
        cache.delete(key);
        throw error;
      })
      .finally(() => {
        if (--activeCalls === 0) totalMs += Math.round(performance.now() - activeSince);
      });
    cache.set(key, task);
    return task;
  }
  async function executeCalls(calls: ToolCall[], signal: AbortSignal) {
    const results = await Promise.all(calls.map((call) => execute(call.name, call.args, signal)));
    return results;
  }
  return {
    entries,
    execute,
    executeCalls,
    get available() {
      return Math.min(slots, context.budget.remaining);
    },
    get totalMs() {
      return totalMs;
    },
  };
}
