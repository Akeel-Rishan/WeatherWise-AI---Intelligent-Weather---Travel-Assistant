import { locationFailure } from '../lib/location-ref.js';
import { defineTool } from './registry.js';
import { toolSchemas } from './schemas.js';
import { resolveWeatherLocation } from './weather-context.js';

export const resolveLocationTool = defineTool({
  name: 'resolveLocation',
  description:
    'Resolve a place name, coordinate string or here. Returns one match or candidate places. Ask the user to choose if ambiguous. Never guess coordinates.',
  inputSchema: toolSchemas.resolveLocation,
  async handler({ query, limit }, ctx) {
    const result = await resolveWeatherLocation({ query }, ctx);
    const { sources, cached, stale, hintIgnored } = result;
    const meta = { sources, cached, stale };
    const notes = hintIgnored
      ? ['The region hint did not match. Used the unfiltered search results.']
      : undefined;
    if (result.status === 'no_default') return locationFailure(result);
    const data =
      result.status === 'resolved'
        ? {
            status: result.status,
            location: result.location,
            resolvedBy: result.resolvedBy,
            candidates: result.alternatives.slice(0, limit),
          }
        : {
            status: result.status,
            candidates: result.status === 'ambiguous' ? result.candidates.slice(0, limit) : [],
          };
    return { ok: true, data, meta, notes };
  },
  *degrade(result) {
    const { candidates } = result.data;
    for (let count = candidates.length - 1; count >= 0; count--)
      yield {
        ...result,
        data: { ...result.data, candidates: candidates.slice(0, count) },
        notes: ['Candidate list shortened to fit the tool output budget.'],
      };
  },
});
