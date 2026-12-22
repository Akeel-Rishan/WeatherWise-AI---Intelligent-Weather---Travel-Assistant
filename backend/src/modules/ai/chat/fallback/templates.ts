import { number, object, rows, string, weatherUnit, type ToolExecution } from '../data.js';
import { buildAdvice } from './advice.js';
import { activityDisclaimer, activityToolNote } from '../../../activities/activity.types.js';
import { formatActivityRange } from '../../../activities/scoring/reasons.js';
import { labelFor } from '../../../activities/scoring/labels.js';

const format = (value: unknown, suffix: string) =>
  number(value) === undefined ? '—' : String(value) + suffix;
const safeText = (value: unknown) => string(value) ?? 'Conditions unavailable';
export function bestWindow(input: Record<string, unknown>[]) {
  let best: { from: string; to: string; peak: number } | undefined;
  const ordered = [...input].sort((a, b) => String(a.time).localeCompare(String(b.time), 'en'));
  for (let i = 1; i < ordered.length; i++) {
    const first = ordered[i - 1],
      last = ordered[i];
    const from = string(first.time),
      to = string(last.time),
      a = number(first.rainChance),
      b = number(last.rainChance);
    if (
      !from ||
      !to ||
      a === undefined ||
      b === undefined ||
      Number(to.slice(0, 2)) - Number(from.slice(0, 2)) !== 1
    )
      continue;
    const peak = Math.max(a, b);
    if (!best || peak < best.peak) best = { from, to, peak };
  }
  return best;
}
function extrema(list: Record<string, unknown>[], key: string, kind: 'min' | 'max') {
  const values = list.flatMap((row) => number(row[key]) ?? []);
  return values.length ? Math[kind](...values) : undefined;
}
function lookupSections(entry: ToolExecution) {
  const { result, name } = entry;
  if (!result.ok) return undefined;
  const data = object(result.data);
  const { meta } = result;
  const unit = weatherUnit(meta);
  const t = meta.units?.temperature ?? '';
  const wind = meta.units?.wind ? ' ' + meta.units.wind : '';
  const rain = meta.units?.precipitation ? ' ' + meta.units.precipitation : '';
  const place = meta.location?.displayName.text;
  const days = rows(data.days);
  const hours = rows(data.rows);
  const summary = object(data.summary);
  let lines: string[] = [];
  let advice: string[] = [];
  if (name === 'getCurrentWeather') {
    const w = object(data.wind),
      today = object(data.today);
    lines = [
      safeText(object(data.condition).label) +
        '. Temperature ' +
        format(data.temperature, t) +
        ', feels like ' +
        format(data.feelsLike, t) +
        '.',
      'Rain chance ' +
        format(data.precipitationProbability, '%') +
        ', wind ' +
        format(w.speed, wind) +
        ', UV ' +
        format(data.uvIndex, '') +
        '.',
    ];
    advice = buildAdvice({
      unit,
      rainChanceMax: number(data.precipitationProbability),
      rainTotalMm: number(data.precipitationNow),
      high: number(today.high),
      low: number(today.low),
      feelsLikeHigh: number(data.feelsLike),
      uvMax: number(data.uvIndex),
      gustMax: number(w.gusts),
      fog: object(data.condition).category === 'fog',
    });
  } else if (name === 'getWeatherForecast') {
    lines = days.map(
      (day) =>
        '- ' +
        safeText(day.date) +
        ' · ' +
        safeText(day.condition) +
        ', high ' +
        format(day.high, t) +
        ', low ' +
        format(day.low, t) +
        ', rain chance ' +
        format(day.rainChanceMax, '%') +
        '.',
    );
    advice = buildAdvice({
      unit,
      rainChanceMax: extrema(days, 'rainChanceMax', 'max'),
      rainTotalMm: extrema(days, 'rainTotalMm', 'max'),
      high: extrema(days, 'high', 'max'),
      low: extrema(days, 'low', 'min'),
      feelsLikeHigh: extrema(days, 'feelsLikeHigh', 'max'),
      uvMax: extrema(days, 'uvMax', 'max'),
      gustMax: extrema(days, 'gustMax', 'max'),
    });
  } else if (name === 'getHourlyForecast') {
    const window = bestWindow(hours);
    const peak = object(summary.peakRainChance);
    lines = [
      window
        ? 'Lowest-rain pair of consecutive hourly readings: ' +
          window.from +
          '–' +
          window.to +
          ' local, with a peak rain chance of ' +
          window.peak +
          '%.'
        : 'No lower-rain window can be identified from these readings.',
      'Temperature ' +
        format(summary.minTemp, t) +
        ' to ' +
        format(summary.maxTemp, t) +
        '. Peak rain chance ' +
        format(peak.value, '%') +
        (string(peak.time) ? ' at ' + peak.time : '') +
        '.',
    ];
    advice = buildAdvice({
      unit,
      rainChanceMax: number(peak.value),
      rainTotalMm: number(summary.totalRainMm),
      high: number(summary.maxTemp),
      low: number(summary.minTemp),
      feelsLikeHigh: extrema(hours, 'feelsLike', 'max'),
      uvMax: extrema(hours, 'uvIndex', 'max'),
      gustMax: extrema(hours, 'gusts', 'max'),
    });
  } else if (name === 'calculateActivityScore' || name === 'findBestTimeWindow') {
    const best = object(data.bestWindow ?? rows(data.top)[0]);
    const score = number(best.score),
      start = string(best.start),
      end = string(best.end);
    const what = string(object(data.activity).label)?.toLowerCase() ?? 'the activity';
    const day = string(best.date ?? data.date);
    lines = [
      score !== undefined && start && end
        ? 'Best time for ' +
          what +
          (day ? ' on ' + day : '') +
          ': ' +
          formatActivityRange(start, end) +
          ' (' +
          score +
          '/100, ' +
          labelFor(score).labelText +
          ').'
        : (string(data.noWindowReason) ?? 'No suitable activity window was found') + '.',
    ];
    if (Array.isArray(best.reasons))
      lines.push(
        ...best.reasons
          .flatMap((item) => (typeof item === 'string' ? [item + '.'] : []))
          .slice(0, 2),
      );
    lines.push(
      ...rows(data.blocks)
        .filter((block) => number(block.score) !== undefined)
        .slice(0, 3)
        .map((block) => {
          const [from, to] = (string(block.time) ?? '').split('-');
          return (
            '- ' +
            (from && to ? formatActivityRange(from, to) : 'Time unavailable') +
            ' · ' +
            format(block.score, '/100') +
            ' (' +
            labelFor(number(block.score) ?? null).labelText +
            ').'
          );
        }),
    );
    if (data.officialWarningsReminder === true || rows(data.warnings).length)
      lines.push('Check official local weather warnings.');
    lines.push(activityDisclaimer);
    if (!data.officialWarningsReminder && !rows(data.warnings).length) {
      const metrics = object(best.metrics);
      advice = buildAdvice({
        unit,
        rainChanceMax: number(metrics.rainChanceMax),
        uvMax: number(metrics.uvMax),
        feelsLikeHigh: number(metrics.feelsLikeMax),
      }).slice(0, 1);
    }
  } else if (name === 'compareDestinations') {
    const winner = object(data.winner);
    const ranked = rows(data.destinations);
    const runner = ranked.find((d) => d.rank === 2);
    const title = (d: Record<string, unknown>) => string(object(d.name).text) ?? 'Destination';
    lines = [
      string(winner.headline) ?? 'Not enough destinations to compare.',
      ...(Array.isArray(winner.reasons)
        ? winner.reasons
            .flatMap((reason) => (typeof reason === 'string' ? [reason] : []))
            .slice(0, 2)
        : []),
      ...(runner && winner.strength !== 'tie'
        ? ['Runner-up: ' + title(runner) + ' (' + format(runner.tripScore, '/100') + ').']
        : []),
      ...ranked.map(
        (d) =>
          '- ' +
          title(d) +
          (d.status === 'unavailable'
            ? ' · Weather data unavailable.'
            : ' · ' +
              format(d.tripScore, '/100') +
              ' · ' +
              format(d.avgTemp, t) +
              ' · Peak rain ' +
              format(d.rainPeak, '%')),
      ),
      activityDisclaimer,
    ];
  } else if (name === 'generateTravelRecommendations') {
    const trip = object(data.trip);
    const packing = object(data.packing);
    const rainPrep = object(data.rain);
    const labels = (value: unknown) =>
      Array.isArray(value) ? value.flatMap((item) => string(item) ?? []) : [];
    lines = [
      'Trip plan · ' + safeText(trip.label),
      ...days.map((day) => {
        const slots = object(day.slots);
        const periods = ['morning', 'afternoon', 'evening'].map((key) => {
          const slot = object(slots[key]);
          const idea = labels(slot.ideas)[0] ?? string(slot.note);
          return (
            key.charAt(0).toUpperCase() +
            key.slice(1) +
            ' ' +
            safeText(slot.mode) +
            (idea ? ' (' + idea + ')' : '')
          );
        });
        return (
          '- Day ' +
          day.day +
          ' · ' +
          safeText(day.weekday) +
          ' ' +
          safeText(day.date) +
          ': ' +
          format(day.low, t) +
          ' to ' +
          format(day.high, t) +
          ', rain chance ' +
          format(day.rainChanceMax, '%') +
          '. ' +
          periods.join('. ') +
          '.'
        );
      }),
      ...rows(data.highlights)
        .slice(0, 2)
        .map(
          (h) =>
            'Best time for ' +
            safeText(h.activity) +
            ': ' +
            safeText(h.weekday) +
            ' ' +
            formatActivityRange(safeText(h.start), safeText(h.end)) +
            ' (' +
            format(h.score, '/100') +
            ').',
        ),
      ...(labels(packing.essential).length
        ? ['Pack: ' + labels(packing.essential).join(', ') + '.']
        : []),
      ...(labels(packing.recommended).length
        ? ['Also consider ' + labels(packing.recommended).slice(0, 3).join(', ') + '.']
        : []),
      ...labels(rainPrep.tips).slice(0, 1),
      ...labels(data.considerations).slice(0, 1),
      ...(object(data.warnings).officialWarningsReminder
        ? ['Check official local weather warnings.']
        : []),
      string(data.disclaimer) ?? activityDisclaimer,
    ];
  } else if (name === 'getHistoricalWeather') {
    const stats = object(data.stats),
      temperature = object(stats.temperature);
    lines = [
      string(data.summary) ?? 'Historical readings are unavailable.',
      'Mean temperature ' +
        format(temperature.mean, t) +
        ', total precipitation ' +
        format(object(stats.rain).totalMm, rain) +
        '.',
    ];
  } else if (name === 'getSavedWeather') {
    const records = data.record ? [object(data.record)] : rows(data.records);
    lines = records
      .slice(0, 3)
      .map(
        (record) =>
          '- ' +
          (string(object(object(record.location).displayName).text) ?? 'Saved weather record') +
          ' · ' +
          safeText(record.startDate) +
          ' to ' +
          safeText(record.endDate),
      );
    if (!lines.length) lines = ['No matching saved weather records were found.'];
  }
  if (!lines.length) return undefined;
  const notes =
    result.notes?.filter(
      (note): note is string => typeof note === 'string' && note !== activityToolNote,
    ) ?? [];
  return {
    place,
    lines,
    notes,
    advice,
    stale: meta.stale && meta.fetchedAt ? 'Saved data from ' + meta.fetchedAt + '.' : undefined,
  };
}

export function renderLookups(entries: ToolExecution[]) {
  const groups = entries.flatMap((entry) => lookupSections(entry) ?? []);
  const headings = new Set<string>();
  const readings = groups.map(({ place, lines }) => {
    const heading = place && !headings.has(place) ? '**' + place + '**\n' : '';
    if (place) headings.add(place);
    return heading + lines.join('\n');
  });
  const notes = new Set(
    groups.flatMap((group) => [...group.notes, ...(group.stale ? [group.stale] : [])]),
  );
  const advice = [...new Set(groups.flatMap((group) => group.advice))];
  const warning = advice.find((line) => line.includes('official local weather warnings'));
  const actions = advice.filter((line) => line !== warning);
  return [
    ...readings,
    [...notes, ...(warning ? [warning] : []), ...actions.slice(0, warning ? 2 : 3)].join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function renderLookup(entry: ToolExecution) {
  return renderLookups([entry]);
}
