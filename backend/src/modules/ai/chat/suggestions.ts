import { placeKey } from './cards.js';
import type { ChatResponse } from './chat.schemas.js';
import type { Focus } from './session-store.js';
import { object, rows, string } from './data.js';

export function buildSuggestions(
  response: Pick<ChatResponse, 'mode' | 'cards' | 'clarification'>,
  focus: Focus,
  previous: Focus,
) {
  if (response.mode === 'blocked' || response.clarification) return [];
  const suggestions = new Set<string>();
  const place = focus.location?.name.text;
  for (const { type, data } of response.cards) {
    if (type === 'trip' && place) {
      const highlight = rows(data.highlights)[0];
      const activity = string(highlight?.activity),
        weekday = string(highlight?.weekday);
      if (activity && weekday)
        suggestions.add('Show the hourly plan for ' + activity + ' on ' + weekday);
      const preferences = object(data.trip).preferences;
      if (!Array.isArray(preferences) || !preferences.includes('carry_light'))
        suggestions.add('What should I pack for ' + place + ' if I want to pack light?');
      suggestions.add('What if we go a day later?');
    }
    if (type === 'comparison') {
      const leader = object(data.winner);
      const name = string(object(leader.name).text);
      const activity = string(object(data.activity).label)?.toLowerCase();
      if (name && activity) {
        if (leader.strength === 'tie')
          suggestions.add('Which day is best for ' + activity + ' in ' + name + '?');
        else {
          suggestions.add('Show the hourly plan for ' + activity + ' in ' + name);
          suggestions.add('What should I pack for ' + name + '?');
        }
      }
    }
    if (response.mode !== 'ai') continue;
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
