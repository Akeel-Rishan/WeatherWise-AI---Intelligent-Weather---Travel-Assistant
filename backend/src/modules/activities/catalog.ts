import { ACTIVITY_RULES_VERSION, activityIds, activityProfiles } from './activity-profiles.js';
export function listActivities() {
  return {
    rulesVersion: ACTIVITY_RULES_VERSION,
    activities: activityIds.map((id) => {
      const { label, iconKey, description, defaultDurationHours, hours, daylight } =
        activityProfiles[id];
      return { id, label, iconKey, description, defaultDurationHours, hours, daylight };
    }),
  };
}
