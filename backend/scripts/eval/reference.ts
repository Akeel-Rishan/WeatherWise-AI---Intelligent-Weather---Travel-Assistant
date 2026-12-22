import type { Test } from 'supertest';
import { z } from 'zod';
import type { EvalReference, Unit } from '../../evals/schema.js';
import type { Fact } from '../../evals/scoring/claims.js';
import { factsForWeather, factsForHistory } from '../../evals/truth/weather.js';
import { localDate, places } from '../../test/fakes/world/places.js';

type Http = { get(path: string): Test; post(path: string): Test };
const numeric = z.number().nullable();
const window = z.object({ start: z.string(), end: z.string(), score: numeric });

const summary = z.object({
  data: z.object({
    summary: z.object({ score: numeric, bestWindow: window.nullable() }),
    blocks: z.array(window),
  }),
});
const comparison = z.object({
  data: z.object({
    winner: z.object({ name: z.string() }).nullable(),
    destinations: z.array(
      z.object({
        tripScore: numeric,
        metrics: z.object({
          temperature: z.object({ avg: numeric }),
          rainChance: z.object({
            peak: numeric,
            peakAt: z.object({ time: z.string() }).nullable(),
          }),
        }),
      }),
    ),
  }),
});
const trip = z.object({
  data: z.object({
    days: z.array(
      z.object({
        high: numeric,
        low: numeric,
        rainChanceMax: numeric,
        slots: z.record(z.string(), z.object({ from: z.string(), to: z.string(), score: numeric })),
      }),
    ),
    highlights: z.array(window),
  }),
});

export async function referenceFor(http: Http, reference: EvalReference, unit: Unit) {
  const facts: Fact[] = [];
  const names: string[] = [];
  const degrees = unit === 'fahrenheit' ? '°F' : '°C';
  function add(kind: Fact['kind'], ...values: (number | null)[]) {
    for (const value of values) {
      if (value === null) continue;
      facts.push(kind === 'temperature' ? { kind, value, unit: degrees } : { kind, value });
    }
  }
  function times(...values: (string | undefined)[]) {
    for (const value of values) {
      if (value && /^\d\d:\d\d$/u.test(value)) {
        add('time', Number(value.slice(0, 2)) * 60 + Number(value.slice(3)));
      }
    }
  }
  if (reference.kind === 'weather') {
    facts.push(...factsForWeather(reference.place, unit, reference.when));
  } else if (reference.kind === 'historical') {
    facts.push(...factsForHistory(reference.place, reference.start, reference.end, unit));
  } else if (reference.kind === 'activity') {
    const place = places[reference.place];
    const response = await http
      .get('/api/activities/plan')
      .query({
        lat: place.lat,
        lon: place.lon,
        date: localDate(place.offset, reference.day),
        activity: reference.activity,
        outlook: false,
        unit,
      })
      .expect(200);
    const { data } = summary.parse(response.body);
    add('score', data.summary.score);
    for (const interval of [...data.blocks, data.summary.bestWindow]) {
      if (!interval || interval.score === null) continue;
      add('score', interval.score);
      times(interval.start, interval.end);
    }
    facts.push(...factsForWeather(reference.place, unit, reference.day ? 'tomorrow' : 'today'));
  } else if (reference.kind === 'compare') {
    const destinations = reference.places.map((key) => {
      const place = places[key];
      return { name: place.name, latitude: place.lat, longitude: place.lon };
    });
    const response = await http
      .post('/api/destinations/compare')
      .send({ destinations, activity: 'sightseeing', when: reference.when, unit })
      .expect(200);
    const { data } = comparison.parse(response.body);
    if (data.winner) names.push(data.winner.name);
    for (const destination of data.destinations) {
      add('score', destination.tripScore);
      add('temperature', destination.metrics.temperature.avg);
      add('percent', destination.metrics.rainChance.peak);
      times(destination.metrics.rainChance.peakAt?.time);
    }
    for (const key of reference.places) facts.push(...factsForWeather(key, unit, 'this_weekend'));
  } else {
    const place = places[reference.place];
    const destination = { name: place.name, latitude: place.lat, longitude: place.lon };
    const response = await http
      .post('/api/travel/plan')
      .send({
        destination,
        days: reference.days,
        startDate: localDate(place.offset, reference.startDay),
        tripType: 'sightseeing',
        unit,
      })
      .expect(200);
    const { data } = trip.parse(response.body);
    for (const day of data.days) {
      add('temperature', day.high, day.low);
      add('percent', day.rainChanceMax);
      for (const slot of Object.values(day.slots)) {
        if (slot.score === null) continue;
        add('score', slot.score);
        times(slot.from, slot.to);
      }
    }
    for (const highlight of data.highlights) {
      add('score', highlight.score);
      times(highlight.start, highlight.end);
    }
  }
  return { facts, names };
}
