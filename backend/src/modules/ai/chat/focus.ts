import type { ResolvedLocationSummary } from '../tools/types.js';
import { preferenceIds, tripTypeIds } from '../../travel/config/trip-types.js';
import { resolvedLocation } from './chat.schemas.js';
import { object, rows, string, type ToolExecution } from './data.js';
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
    if (entry.name === 'generateTravelRecommendations') {
      const trip = object(data.trip);
      const start = string(trip.startDate),
        end = string(trip.endDate);
      if (start && end) focus.when = start + '..' + end;
      focus.location = entry.result.meta.location ?? focus.location;
      focus.tripType = tripTypeIds.find((id) => id === object(trip.tripType).id);
      const preferences = trip.preferences;
      focus.tripPreferences = preferenceIds.filter(
        (id) => Array.isArray(preferences) && preferences.includes(id),
      );
      focus.tripTravelDays = trip.includeTravelDays === true;
      focus.tripActivities = rows(trip.activities).flatMap(
        (item) => recognizeActivity(string(item.id) ?? '') ?? [],
      );
      focus.activity = focus.tripActivities[0] ?? focus.activity;
      continue;
    }
    if (
      entry.name === 'compareDestinations' ||
      entry.name === 'calculateActivityScore' ||
      entry.name === 'findBestTimeWindow'
    ) {
      focus.tripType = undefined;
      focus.tripActivities = undefined;
      focus.tripPreferences = undefined;
      focus.tripTravelDays = undefined;
    }
    if (entry.name === 'compareDestinations') {
      focus.comparisonPlaces = rows(data.destinations)
        .sort((a, b) => Number(a.index) - Number(b.index))
        .flatMap((item) => string(object(object(item.place).displayName).text) ?? []);
    }
    const resolved =
      entry.result.meta.location ??
      (data.status === 'resolved' ? resolvedLocation.safeParse(data.location).data : undefined);
    if (resolved) focus.location = resolved;
    const when =
      string(object(entry.args).when) ??
      (entry.name === 'compareDestinations' ? string(object(data.range).when) : undefined);
    if (when) focus.when = when;
    const activity =
      string(object(entry.args).activity) ??
      (entry.name === 'compareDestinations' ? string(object(data.activity).id) : undefined);
    if (activity) focus.activity = recognizeActivity(activity) ?? focus.activity;
  }
  return focus;
}
import { recognizeActivity } from '../../activities/activity-profiles.js';
