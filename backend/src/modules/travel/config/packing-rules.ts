import type { PackingItem, TripInput } from '../trip.types.js';
import type { TripFacts as Facts } from '../engine/trip-facts.js';
import { convertTemperature, unitsFor } from '../../weather/lib/units.js';
import { quantityFor } from '../packing/quantities.js';

export const categoryLabels = {
  clothing: 'Clothing',
  rain_protection: 'Rain protection',
  sun_heat: 'Sun and heat',
  footwear: 'Footwear',
  activity_gear: 'Activity gear',
  essentials: 'Essentials',
};
type Priority = PackingItem['priority'];
type Rule = Pick<PackingItem, 'id' | 'category' | 'label'> & {
  priority: Priority | ((facts: Facts) => Priority);
  predicate: (facts: Facts) => boolean;
  reasonTemplate: (facts: Facts, unit: TripInput['unit']) => string;
  quantity?: (days: number) => number;
};
const at = (n: number | null, k: number) => n !== null && n >= k;
const below = (n: number | null, k: number) => n !== null && n <= k;
const temp = (n: number | null, u: TripInput['unit']) =>
  convertTemperature(n, u) + unitsFor(u).temperature;
const warm = (f: Facts, u: TripInput['unit']) =>
  f.daytimeMax === null
    ? 'A breathable layer for the trip.'
    : 'Daytime feels like up to ' + temp(f.daytimeMax, u) + '.';
const cold = (f: Facts, u: TripInput['unit']) =>
  'The coolest hours feel like ' + temp(f.feelsLikeMin, u) + '.';
const rain = (f: Facts) =>
  f.rainChanceMax === null
    ? 'Expected precipitation totals ' + Math.round((f.rainMm ?? 0) * 10) / 10 + ' mm.'
    : 'Rain chance peaks at ' +
      f.rainChanceMax +
      '%' +
      (f.rainPeakWeekday ? ' on ' + f.rainPeakWeekday : '') +
      '.';
const uv = (f: Facts) =>
  'UV reaches ' +
  f.uvMax +
  '.' +
  (f.isBeach ? ' Consider reef-safe sun protection where appropriate.' : '');
const adventure = (f: Facts) => f.tripType === 'adventure_travel';
const walkers = (f: Facts) =>
  f.isHiking ||
  f.isRoad ||
  f.activities.includes('sightseeing') ||
  ['sightseeing', 'solo_travelling', 'family_vacation'].includes(f.tripType);
const always = () => true;
const activity =
  (...ids: Facts['activities']) =>
  (f: Facts) =>
    ids.some((id) => f.activities.includes(id));
const rule = (
  id: string,
  category: Rule['category'],
  label: string,
  priority: Rule['priority'],
  predicate: Rule['predicate'],
  reasonTemplate: Rule['reasonTemplate'],
  quantity?: Rule['quantity'],
): Rule => ({ id, category, label, priority, predicate, reasonTemplate, quantity });
export const packingRules: Rule[] = [
  rule(
    'tops',
    'clothing',
    'Light breathable tops',
    (f) => (at(f.daytimeMax, 24) ? 'essential' : 'recommended'),
    always,
    warm,
    quantityFor.tops,
  ),
  rule(
    'light_bottoms',
    'clothing',
    'Shorts or light trousers',
    'recommended',
    (f) => at(f.daytimeMax, 26),
    warm,
    quantityFor.bottoms,
  ),
  rule(
    'long_sleeve',
    'clothing',
    'Long-sleeve layer',
    'recommended',
    (f) => below(f.eveningMin, 22),
    (f, u) => 'Evenings feel as cool as ' + temp(f.eveningMin, u) + '.',
  ),
  rule(
    'fleece',
    'clothing',
    'Sweater or fleece',
    (f) => (below(f.feelsLikeMin, 14) ? 'essential' : 'recommended'),
    (f) => below(f.feelsLikeMin, 18),
    cold,
  ),
  rule(
    'warm_jacket',
    'clothing',
    'Warm jacket',
    'essential',
    (f) => below(f.feelsLikeMin, 14),
    cold,
  ),
  rule(
    'thermal_base',
    'clothing',
    'Thermal base layer',
    'recommended',
    (f) => below(f.feelsLikeMin, 8),
    cold,
  ),
  rule(
    'hat_gloves',
    'clothing',
    'Warm hat and gloves',
    (f) => (below(f.feelsLikeMin, 8) ? 'recommended' : 'optional'),
    (f) => below(f.feelsLikeMin, 12),
    cold,
  ),
  rule(
    'windproof',
    'clothing',
    'Windproof jacket',
    'recommended',
    (f) => at(f.gustMax, 40) || at(f.windMax, 30),
    (f) =>
      at(f.gustMax, 40)
        ? 'Gusts reach ' + f.gustMax + ' km/h.'
        : 'Wind reaches ' + f.windMax + ' km/h.',
  ),
  rule(
    'quick_dry',
    'clothing',
    'Quick-dry clothing',
    'recommended',
    (f) => at(f.humidityAvg, 75) || at(f.rainMm, 5),
    (f) =>
      at(f.humidityAvg, 75)
        ? 'Average humidity is ' + Math.round(f.humidityAvg ?? 0) + '%.'
        : rain(f),
  ),
  rule(
    'swimwear',
    'clothing',
    'Swimwear',
    'essential',
    (f) => f.isBeach,
    () => 'A beach visit is part of the plan.',
    quantityFor.swimwear,
  ),
  rule(
    'smart_outfit',
    'clothing',
    'Smart casual outfit',
    'recommended',
    (f) => f.isBusiness,
    () => 'Useful for business commitments.',
  ),
  rule(
    'child_clothes',
    'clothing',
    'Spare change of clothes for children',
    'essential',
    (f) => f.hasChildren,
    () => 'A spare set helps after wet or warm outings.',
  ),
  rule(
    'underwear_socks',
    'clothing',
    'Underwear and socks',
    'recommended',
    always,
    () => 'A change for each day and one spare.',
    quantityFor.socks,
  ),
  rule(
    'umbrella',
    'rain_protection',
    'Compact umbrella',
    (f) => (at(f.rainChanceMax, 60) ? 'essential' : 'recommended'),
    (f) => at(f.rainChanceMax, 40) || at(f.rainMm, 1),
    rain,
  ),
  rule(
    'rain_jacket',
    'rain_protection',
    'Rain jacket or poncho',
    (f) => (f.outdoorHeavy || f.isHiking || adventure(f) ? 'essential' : 'recommended'),
    (f) => at(f.rainChanceMax, 50),
    rain,
  ),
  rule(
    'bag_cover',
    'rain_protection',
    'Waterproof bag cover or dry bag',
    'recommended',
    (f) => at(f.rainChanceMax, 50) && (f.isHiking || adventure(f) || f.isBeach || f.isRoad),
    rain,
  ),
  rule(
    'phone_pouch',
    'rain_protection',
    'Waterproof pouch for electronics',
    'recommended',
    (f) => at(f.rainChanceMax, 40),
    rain,
  ),
  rule('dry_socks', 'rain_protection', 'Spare dry socks', 'optional', (f) => at(f.rainMm, 5), rain),
  rule(
    'sunscreen',
    'sun_heat',
    'Sunscreen',
    (f) => (at(f.uvMax, 6) ? 'essential' : 'recommended'),
    (f) => at(f.uvMax, 3),
    uv,
  ),
  rule('sunglasses', 'sun_heat', 'Sunglasses', 'recommended', (f) => at(f.uvMax, 6), uv),
  rule(
    'sun_hat',
    'sun_heat',
    'Sun hat or cap',
    'recommended',
    (f) => at(f.uvMax, 6) || at(f.daytimeMax, 30),
    (f, u) => (at(f.uvMax, 6) ? uv(f) : warm(f, u)),
  ),
  rule(
    'water_bottle',
    'sun_heat',
    'Reusable water bottle',
    (f) => (at(f.daytimeMax, 30) ? 'essential' : 'recommended'),
    (f) => at(f.daytimeMax, 26),
    warm,
  ),
  rule(
    'electrolytes',
    'sun_heat',
    'Electrolyte drink mix',
    'optional',
    (f) => at(f.daytimeMax, 33) && f.outdoorHeavy,
    warm,
  ),
  rule(
    'repellent',
    'sun_heat',
    'Insect repellent',
    'optional',
    (f) => at(f.humidityAvg, 70) && at(f.daytimeMax, 22) && f.outdoorHeavy,
    (f) => 'Average humidity is ' + Math.round(f.humidityAvg ?? 0) + '%.',
  ),
  rule(
    'walking_shoes',
    'footwear',
    'Comfortable walking shoes',
    (f) => (walkers(f) || (f.isBusiness && f.activities.length > 0) ? 'essential' : 'recommended'),
    always,
    () => 'Useful for time on foot.',
  ),
  rule(
    'hiking_boots',
    'footwear',
    'Hiking shoes or boots with good grip',
    'essential',
    (f) => f.isHiking || adventure(f),
    (f) =>
      at(f.rainChanceMax, 50)
        ? rain(f) + ' Expect some wet surfaces.'
        : 'The plan includes trail activity.',
  ),
  rule(
    'waterproof_shoes',
    'footwear',
    'Waterproof footwear',
    'recommended',
    (f) => at(f.rainChanceMax, 50) && walkers(f),
    rain,
  ),
  rule(
    'sandals',
    'footwear',
    'Sandals or flip-flops',
    'recommended',
    (f) => f.isBeach || at(f.daytimeMax, 28),
    (f, u) => (f.isBeach ? 'The plan includes beach time.' : warm(f, u)),
  ),
  rule(
    'sports_shoes',
    'footwear',
    'Sports shoes',
    'recommended',
    activity('running', 'football', 'cricket', 'cycling'),
    () => 'The plan includes sport.',
  ),
  rule(
    'daypack',
    'activity_gear',
    'Small daypack',
    'recommended',
    (f) => f.isHiking || activity('sightseeing', 'event')(f),
    () => 'Keep layers and water together during outings.',
  ),
  rule(
    'trekking_poles',
    'activity_gear',
    'Trekking poles',
    'optional',
    (f) => f.isHiking,
    () => 'Useful for uneven trails.',
  ),
  rule(
    'helmet',
    'activity_gear',
    'Cycling helmet',
    'essential',
    activity('cycling'),
    () => 'Cycling is on the plan.',
  ),
  rule(
    'cycling_gloves',
    'activity_gear',
    'Padded cycling gloves',
    'optional',
    activity('cycling'),
    () => 'Extra comfort for cycling.',
  ),
  rule(
    'sports_kit',
    'activity_gear',
    'Breathable sports kit',
    'recommended',
    activity('running', 'football', 'cricket'),
    () => 'The plan includes sport.',
  ),
  rule(
    'lens_cloth',
    'activity_gear',
    'Lens cloth',
    'recommended',
    activity('photography'),
    () => 'Photography is on the plan.',
  ),
  rule(
    'camera_cover',
    'activity_gear',
    'Camera rain cover',
    'recommended',
    (f) => activity('photography')(f) && at(f.rainChanceMax, 40),
    rain,
  ),
  rule(
    'towel',
    'activity_gear',
    'Beach towel',
    'recommended',
    (f) => f.isBeach,
    () => 'The plan includes beach time.',
  ),
  rule(
    'picnic_blanket',
    'activity_gear',
    'Light picnic blanket',
    'recommended',
    activity('picnic'),
    () => 'A picnic is on the plan.',
  ),
  rule(
    'power_bank',
    'essentials',
    'Portable power bank',
    'optional',
    (f) => f.outdoorHeavy,
    () => 'Outdoor outings may be away from charging points.',
  ),
  rule(
    'first_aid',
    'essentials',
    'Small first-aid kit',
    'optional',
    (f) => f.isHiking || adventure(f),
    () => 'The plan includes outdoor adventure or trail activity.',
  ),
];
