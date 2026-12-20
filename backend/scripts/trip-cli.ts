import 'dotenv/config';
import { parseArgs } from 'node:util';
import { getTripPlan } from '../src/modules/travel/plan.service.js';
import { getTripOverview } from '../src/modules/travel/overview/service.js';
import { tripBody } from '../src/modules/travel/trip.schemas.js';

const { values } = parseArgs({
  options: {
    lat: { type: 'string' },
    lon: { type: 'string' },
    name: { type: 'string' },
    type: { type: 'string', default: 'sightseeing' },
    activities: { type: 'string' },
    prefs: { type: 'string' },
    start: { type: 'string' },
    days: { type: 'string', default: '3' },
    when: { type: 'string' },
    unit: { type: 'string', default: 'celsius' },
    now: { type: 'string' },
    overview: { type: 'boolean' },
    'no-llm': { type: 'boolean' },
    travel: { type: 'boolean' },
  },
});
const args = tripBody.parse({
  destination: {
    name: values.name ?? 'Selected destination',
    latitude: Number(values.lat),
    longitude: Number(values.lon),
  },
  tripType: values.type,
  activities: values.activities?.split(','),
  preferences: values.prefs?.split(','),
  unit: values.unit,
  includeTravelDays: values.travel,
  ...(values.when ? { when: values.when } : { startDate: values.start, days: Number(values.days) }),
});
const now = values.now ? new Date(values.now) : undefined;
const plan = await getTripPlan({ ...args, now });
console.log(plan.trip.label + ' · ' + plan.trip.tripType.label);
console.table(
  plan.days.map((day) => ({
    date: day.date,
    morning: day.slots.morning.mode,
    afternoon: day.slots.afternoon.mode,
    evening: day.slots.evening.mode,
    rain: day.rainChanceMax,
  })),
);
if (plan.highlights.length)
  console.table(
    plan.highlights.map(({ activity, weekday, start, end, score }) => ({
      activity,
      weekday,
      start,
      end,
      score,
    })),
  );
for (const group of plan.packing.groups) {
  console.log(group.label);
  for (const item of group.items)
    console.log(
      '  ' +
        [item.priority, item.label, item.quantityHint, item.reason].filter(Boolean).join(' · '),
    );
}
console.log(plan.disclaimer);
console.log('Rain preparation · ' + plan.rainPreparation.level);
for (const tip of plan.rainPreparation.tips) console.log('  ' + tip);
for (const item of plan.considerations) console.log('  ' + item.text);
for (const alternative of plan.alternatives)
  console.log('  ' + alternative.text + ' ' + alternative.pool.join(', '));
if (values.overview || values['no-llm']) {
  const overview = await getTripOverview({ ...args, now }, values['no-llm']);
  console.log(
    overview.mode +
      (overview.degradedReason ? ' (' + overview.degradedReason + ')' : '') +
      ' · ' +
      overview.overview.text,
  );
}
