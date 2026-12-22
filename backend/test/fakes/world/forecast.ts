import capture from '../../../src/modules/weather/fixtures/colombo.json' with { type: 'json' };
import archiveCapture from '../../../src/modules/weather/fixtures/colombo-archive.json' with { type: 'json' };
import recentCapture from '../../../src/modules/weather/fixtures/colombo-recent.json' with { type: 'json' };
import { coordinatePlace, entries, localDate, places, WORLD_NOW, type PlaceKey } from './places.js';

const indexes = (length: number) => Array.from({ length }, (_, index) => index);
const knownPlace = (key: PlaceKey) => entries.find(([id]) => id === key)![1];
const location = (key: PlaceKey, lat: number, lon: number) => {
  const place = knownPlace(key);
  return {
    latitude: lat,
    longitude: lon,
    elevation: place.elevation ?? 15,
    timezone: place.zone,
    timezone_abbreviation: place.zone === 'Asia/Colombo' ? 'IST' : place.zone.split('/').at(-1),
    utc_offset_seconds: place.offset,
  };
};
const time = (day: string, hour: number) => day + 'T' + String(hour).padStart(2, '0') + ':00';

export function forecastFor(key: PlaceKey, lat = places[key].lat, lon = places[key].lon) {
  const place = knownPlace(key);
  const days = indexes(7).map((index) => localDate(place.offset, index));
  const dates = indexes(168);
  const hour = (index: number) => index % 24;
  const round = (n: number) => Math.round(n * 10) / 10;
  const temperature = (index: number) =>
    round(place.low + (place.high - place.low) * Math.max(0, 1 - Math.abs(hour(index) - 14) / 12));
  const chance = (index: number) =>
    hour(index) < 11
      ? Math.min(10, place.rain)
      : hour(index) >= 15
        ? place.rain
        : Math.round(place.rain / 2);
  const rain = (index: number) => (chance(index) >= 60 ? 0.3 : 0);
  const code = (index: number) => place.condition ?? (chance(index) >= 60 ? 80 : 2);
  const daylight = (index: number) => (hour(index) >= 6 && hour(index) < 18 ? 1 : 0);
  const currentDate = new Date(Date.parse(WORLD_NOW) + place.offset * 1000)
    .toISOString()
    .slice(0, 16);
  const currentHour = Number(currentDate.slice(11, 13));
  const wind = place.wind ?? 12;
  return {
    ...location(key, lat, lon),
    current: {
      ...capture.current,
      time: currentDate,
      temperature_2m: temperature(currentHour),
      apparent_temperature: temperature(currentHour) + 1,
      weather_code: code(currentHour),
      relative_humidity_2m: 76,
      precipitation: rain(currentHour),
      wind_speed_10m: wind,
      wind_gusts_10m: wind + 8,
      is_day: daylight(currentHour),
    },
    hourly: {
      time: dates.map((i) => time(days[Math.floor(i / 24)], hour(i))),
      temperature_2m: dates.map(temperature),
      apparent_temperature: dates.map((i) => temperature(i) + 1),
      relative_humidity_2m: dates.map(() => 76),
      precipitation_probability: dates.map((i) => (key === 'nulldata' ? null : chance(i))),
      precipitation: dates.map(rain),
      weather_code: dates.map(code),
      cloud_cover: dates.map(() => 35),
      wind_speed_10m: dates.map(() => wind),
      wind_gusts_10m: dates.map(() => wind + 8),
      uv_index: dates.map((i) => (key === 'nulldata' ? null : daylight(i) ? 5 : 0)),
      visibility: dates.map(() => (key === 'nulldata' ? null : key === 'foggyton' ? 750 : 15000)),
      is_day: dates.map(daylight),
    },
    daily: {
      time: days,
      weather_code: days.map(() => code(15)),
      temperature_2m_max: days.map(() => place.high),
      temperature_2m_min: days.map(() => place.low),
      apparent_temperature_max: days.map(() => place.high + 1),
      apparent_temperature_min: days.map(() => place.low + 1),
      sunrise: days.map((day) => time(day, 6)),
      sunset: days.map((day) => time(day, 18)),
      daylight_duration: days.map(() => 43200),
      uv_index_max: days.map(() => (key === 'nulldata' ? null : 5)),
      precipitation_sum: days.map(() => (chance(15) >= 60 ? 2.7 : 0)),
      precipitation_probability_max: days.map(() => (key === 'nulldata' ? null : place.rain)),
      wind_speed_10m_max: days.map(() => wind),
      wind_gusts_10m_max: days.map(() => wind + 8),
    },
  };
}

function historical(url: URL, key: PlaceKey, lat: number, lon: number, recent: boolean) {
  const fixture = recent ? recentCapture : archiveCapture;
  const days = recent
    ? indexes(Number(url.searchParams.get('past_days') ?? '1') + 1).map((i, _, items) =>
        localDate(knownPlace(key).offset, i - items.length + 1),
      )
    : indexes(
        Math.max(
          0,
          Math.min(
            366,
            1 +
              Math.round(
                (Date.parse(url.searchParams.get('end_date') ?? '') -
                  Date.parse(url.searchParams.get('start_date') ?? '')) /
                  86_400_000,
              ),
          ),
        ),
      ).map((i) =>
        new Date(Date.parse(url.searchParams.get('start_date')!) + 86_400_000 * i)
          .toISOString()
          .slice(0, 10),
      );
  const daily = Object.fromEntries(
    Object.entries(fixture.daily).map(([field, values]) => [
      field,
      days.map((day, index) =>
        field === 'time'
          ? day
          : field === 'sunrise'
            ? time(day, 6)
            : field === 'sunset'
              ? time(day, 18)
              : values[index % values.length],
      ),
    ]),
  );
  return {
    ...location(key, lat, lon),
    ...(recent && { current: { ...recentCapture.current, time: forecastFor(key).current.time } }),
    daily,
  };
}

const fold = (value: string) => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();
function search(url: URL) {
  const term = fold(url.searchParams.get('name') ?? '');
  const alias = term === 'londn' ? 'london' : term === '00100' ? 'colombo' : term;
  return entries.flatMap(([key, place], i) => {
    const label = fold(place.name);
    if (!alias || !(label.includes(alias) || alias === label + ', ' + fold(place.region)))
      return [];
    return [
      {
        id: i + 1,
        name: place.name,
        latitude: place.lat,
        longitude: place.lon,
        elevation: place.elevation ?? 15,
        timezone: place.zone,
        country: place.country,
        country_code: place.code,
        admin1: place.region,
        population: place.population ?? null,
        feature_code: 'PPL',
        key,
      },
    ];
  });
}

function nominatim(key: PlaceKey) {
  const place = knownPlace(key);
  return {
    place_id: entries.findIndex(([id]) => key === id) + 1,
    name: place.name,
    lat: String(place.lat),
    lon: String(place.lon),
    display_name: [place.name, place.region, place.country].join(', '),
    address: {
      city: place.name,
      state: place.region,
      country: place.country,
      country_code: place.code.toLowerCase(),
    },
  };
}

export function resolveWorld(url: URL) {
  const lat = Number(url.searchParams.get('latitude') ?? url.searchParams.get('lat'));
  const lon = Number(url.searchParams.get('longitude') ?? url.searchParams.get('lon'));
  const match = coordinatePlace(lat, lon);
  const key = match?.[0] ?? 'colombo';
  if (url.pathname === '/v1/forecast') {
    return url.searchParams.has('past_days')
      ? historical(url, key, lat, lon, true)
      : forecastFor(key, lat, lon);
  }
  if (url.pathname === '/v1/archive') return historical(url, key, lat, lon, false);
  if (url.pathname === '/v1/search') return { results: search(url) };
  if (url.pathname === '/reverse') return match ? nominatim(key) : { error: 'Unable to geocode' };
  if (url.pathname === '/search')
    return fold(url.searchParams.get('q') ?? '') === 'sigiriya rock' ? [nominatim('sigiriya')] : [];
}
