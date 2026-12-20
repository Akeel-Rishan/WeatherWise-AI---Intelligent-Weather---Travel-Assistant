import { getClarification, clarificationText } from '../cards.js';
import type { ChatPlace, Clarification, DegradedReason } from '../chat.schemas.js';
import type { ResolvedLocationSummary } from '../../tools/types.js';
import type { ToolExecution } from '../data.js';
import type { Focus } from '../session-store.js';
import { routeMessage } from './router.js';
import { venueScopeReply } from './trip-intent.js';
import { renderLookup, renderLookups } from './templates.js';

type Execute = (name: string, args: unknown) => Promise<ToolExecution>;
const names = {
  current: 'getCurrentWeather',
  forecast: 'getWeatherForecast',
  hourly: 'getHourlyForecast',
  historical: 'getHistoricalWeather',
  saved: 'getSavedWeather',
  activity: 'calculateActivityScore',
  activity_range: 'findBestTimeWindow',
  compare: 'compareDestinations',
  trip: 'generateTravelRecommendations',
};
export async function runFallback({
  message,
  focus,
  selectedLocation,
  degradedReason,
  entries,
  execute,
  signal,
  choice,
}: {
  message: string;
  focus: Focus;
  selectedLocation?: ChatPlace;
  degradedReason: DegradedReason;
  entries: ToolExecution[];
  execute: Execute;
  signal: AbortSignal;
  choice?: ResolvedLocationSummary;
}): Promise<{ text: string; clarification: Clarification | null }> {
  const route = routeMessage(message, { focus, selectedLocation });
  const location = choice
    ? {
        kind: 'focus' as const,
        latitude: choice.latitude,
        longitude: choice.longitude,
        name: choice.name.text,
      }
    : route.location;
  const banner =
    degradedReason === 'grounding_failed'
      ? 'Here are the exact figures from the available weather data.'
      : 'The AI assistant is temporarily unavailable, so here is the latest available data.';
  let clarification = getClarification(entries);
  if (clarification) return { text: clarificationText(clarification), clarification };
  if (route.intent === 'trip' && route.venue) return { text: venueScopeReply, clarification: null };
  if ('unsupportedDays' in route && route.unsupportedDays)
    return {
      text: 'Forecasts cover up to seven local days. Would you like the nearest available forecast?',
      clarification: null,
    };
  const name = names[route.intent];
  if (route.intent === 'compare' && route.places.length < 2)
    return { text: 'Which places should I compare?', clarification: null };
  let matching = entries.filter(
    (entry) =>
      entry.name === name && (entry.result.ok || entry.result.error.code !== 'TOOL_TIMEOUT'),
  );
  if (!matching.length && degradedReason === 'grounding_failed')
    matching = entries.filter((entry) => entry.result.ok && renderLookup(entry));
  if (
    !matching.length &&
    route.intent !== 'saved' &&
    route.intent !== 'compare' &&
    location.kind === 'none'
  )
    return {
      text:
        route.intent === 'trip'
          ? 'Which destination are you planning for?'
          : 'Which place should I check?',
      clarification: null,
    };
  if (!matching.length && !signal.aborted && degradedReason !== 'grounding_failed') {
    const place =
      location.kind === 'query'
        ? { query: location.query }
        : location.kind === 'here'
          ? { query: 'here' }
          : location.kind === 'focus'
            ? { latitude: location.latitude, longitude: location.longitude, name: location.name }
            : undefined;
    const args =
      route.intent === 'saved'
        ? { ...(location.kind === 'query' ? { query: location.query } : {}) }
        : route.intent === 'compare'
          ? {
              places: route.places.map((name) =>
                choice?.name.text.toLowerCase() === name.toLowerCase()
                  ? choice.displayName.text
                  : name,
              ),
              activity: route.activity,
              when: route.when,
            }
          : route.intent === 'trip'
            ? { ...route.args, location: place }
            : {
                location: place,
                ...(route.intent === 'current' ? {} : { when: route.when }),
                ...(route.intent === 'activity' || route.intent === 'activity_range'
                  ? { activity: route.activity }
                  : {}),
                ...('hourRange' in route ? route.hourRange : {}),
              };
    const primary = await execute(name, args);
    matching = [primary];
    if (primary.result.ok && route.intent === 'current' && !signal.aborted)
      matching.push(await execute('getWeatherForecast', { location: place, when: 'today' }));
  }
  clarification = getClarification(matching);
  if (clarification) return { text: clarificationText(clarification), clarification };
  const success = renderLookups(matching);
  if (success) return { text: banner + '\n\n' + success, clarification: null };
  const failure = matching.find(({ result }) => !result.ok)?.result;
  const explanation =
    failure &&
    !failure.ok &&
    [
      'DATE_OUT_OF_RANGE',
      'LOCATION_NOT_FOUND',
      'UPSTREAM_UNAVAILABLE',
      'INVALID_ARGUMENTS',
    ].includes(failure.error.code)
      ? failure.error.message
      : 'Weather data is temporarily unavailable. Please try again in a moment.';
  return {
    text:
      failure && !failure.ok && failure.error.code === 'LOCATION_NOT_FOUND'
        ? explanation + ' Could you give a more specific place name?'
        : explanation,
    clarification: null,
  };
}
