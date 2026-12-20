import { tripResponse, tripOverviewResponse } from '@/types/trip';
import { chatCardSchema } from '@/types/chat';
import ella from './ella.json';

export const ellaTrip = tripResponse.parse(ella);
const summary = {
  overview: {
    text: 'The morning is the better option for outdoor plans. Keep a sheltered alternative ready during heavier showers. Pack the warm jacket and a compact umbrella.',
  },
  grounding: { status: 'verified', claimsChecked: 0, ungroundedCount: 0 },
  basis: { fetchedAt: ellaTrip.meta.fetchedAt, stale: false, unit: ellaTrip.unit },
  generatedAt: ellaTrip.meta.generatedAt,
};
export const ellaAi = tripOverviewResponse.parse({ ...summary, mode: 'ai', degradedReason: null });
export const ellaTemplate = tripOverviewResponse.parse({
  ...summary,
  mode: 'template',
  degradedReason: 'ai_unavailable',
  grounding: { ...summary.grounding, status: 'not_applicable' },
});
const tagged = (text: string) => ({ text, untrusted: true as const });
const parsedCard = chatCardSchema.parse({
  type: 'trip',
  title: 'Trip plan',
  location: {
    name: tagged('Ella'),
    displayName: tagged('Ella, Sri Lanka'),
    admin1: null,
    country: null,
    countryCode: 'LK',
    latitude: ellaTrip.destination.latitude,
    longitude: ellaTrip.destination.longitude,
    timezone: ellaTrip.destination.timezone,
  },
  unit: ellaTrip.unit,
  units: ellaTrip.units,
  meta: {
    fetchedAt: ellaTrip.meta.fetchedAt,
    cached: true,
    stale: true,
    timezone: ellaTrip.destination.timezone,
    localDate: ellaTrip.availableWindow.from,
  },
  data: {
    trip: ellaTrip.trip,
    days: ellaTrip.days.map((day) => ({ ...day, condition: day.condition?.label ?? null })),
    packing: {
      essential: ellaTrip.packing.groups.flatMap((g) =>
        g.items.filter((i) => i.priority === 'essential').map((item) => item.label),
      ),
    },
    rain: { level: ellaTrip.rainPreparation.level },
    considerations: ellaTrip.considerations.map((item) => item.text),
    warnings: ellaTrip.warnings,
    disclaimer: ellaTrip.disclaimer,
  },
});
if (parsedCard.type !== 'trip') throw new Error('Expected the trip card fixture.');
export const ellaTripCard = parsedCard;
