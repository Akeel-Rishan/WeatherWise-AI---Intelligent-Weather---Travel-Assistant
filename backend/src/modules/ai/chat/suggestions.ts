import { placeKey } from './cards.js';
import type { ChatResponse } from './chat.schemas.js';
import type { Focus } from './session-store.js';

export function buildSuggestions(
  response: Pick<ChatResponse, 'mode' | 'cards' | 'clarification'>,
  focus: Focus,
  previous: Focus,
) {
  if (response.mode !== 'ai' || response.clarification) return [];
  const suggestions = new Set<string>();
  const place = focus.location?.name.text;
  for (const { type } of response.cards) {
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
  }
  return [...suggestions].slice(0, 3);
}
