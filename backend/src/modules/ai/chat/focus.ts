import type { ResolvedLocationSummary } from '../tools/types.js';
import { resolvedLocation } from './chat.schemas.js';
import { object, string, type ToolExecution } from './data.js';
import type { Focus } from './session-store.js';

export function findActivity(text: string) {
  return recognizeActivity(text);
}
export function updateFocus(
  previous: Focus,
  executions: ToolExecution[],
  message: string,
  choice?: ResolvedLocationSummary,
): Focus {
  const focus = {
    ...previous,
    location: choice ?? previous.location,
    activity: findActivity(message) ?? previous.activity,
  };
  for (const entry of executions) {
    if (!entry.result.ok) continue;
    const data = object(entry.result.data);
    const resolved =
      entry.result.meta.location ??
      (data.status === 'resolved' ? resolvedLocation.safeParse(data.location).data : undefined);
    if (resolved) focus.location = resolved;
    const when = string(object(entry.args).when);
    if (when) focus.when = when;
    const activity = string(object(entry.args).activity);
    if (activity) focus.activity = recognizeActivity(activity) ?? focus.activity;
  }
  return focus;
}
import { recognizeActivity } from '../../activities/activity-profiles.js';
