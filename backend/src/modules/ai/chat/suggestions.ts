import { placeKey } from './cards.js';
import type { ChatResponse } from './chat.schemas.js';
import type { Focus } from './session-store.js';
import { object, rows, string } from './data.js';

export function buildSuggestions(
  response: Pick<ChatResponse, 'mode' | 'cards' | 'clarification'>,
  focus: Focus,
  previous: Focus,
) {
  if (response.mode !== 'ai' || response.clarification) return [];
  const suggestions = new Set<string>();
  const place = focus.location?.name.text;
  for (const { type, data } of response.cards) {
    if ((type === 'current' || type === 'forecast') && place) {
      suggestions.add('What should I pack for ' + place + '?');
      suggestions.add(
        'When is the best time to go out' +
          (focus.when ? ' ' + focus.when.replaceAll('_', ' ') : '') +
          '?',
      );
      if (previous.location && placeKey(focus.location) !== placeKey(previous.location))
        suggestions.add('How does it compare with ' + previous.location.name.text + '?');
    }
    if (type === 'hourly' && focus.activity)
      suggestions.add('Is it good for ' + focus.activity + '?');
    if (type === 'historical') suggestions.add('How does that compare with the forecast?');
    if (type === 'activity' && place) {
      const top = rows(data.top)[0];
      const activity = string(object(data.activity).label)?.toLowerCase();
      const weekday = top && string(top.weekday);
      if (weekday) suggestions.add('Show the hourly breakdown for ' + weekday);
      else if (activity) {
        suggestions.add('Which day is best for ' + activity + ' this week?');
        suggestions.add('What should I wear for ' + activity + '?');
      }
    }
  }
  return [...suggestions].slice(0, 3);
}
