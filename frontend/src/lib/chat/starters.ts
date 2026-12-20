export const starters = [
  {
    id: 'rain',
    category: 'Daily weather',
    text: 'Will it rain today?',
    usesHere: true,
    alternative: 'Will it rain in Colombo, Sri Lanka today?',
  },
  {
    id: 'clothing',
    category: 'Clothing',
    text: 'What should I wear tomorrow?',
    usesHere: true,
    alternative: 'What should I wear in Kandy, Sri Lanka tomorrow?',
  },
  {
    id: 'sports',
    category: 'Sports',
    text: 'Can I play cricket this evening?',
    usesHere: true,
    alternative: 'Can I play cricket in Galle this evening?',
  },
  {
    id: 'timing',
    category: 'Scheduling',
    text: 'When should I go jogging?',
    usesHere: true,
    alternative: 'When should I go jogging in Colombo, Sri Lanka?',
  },
  { id: 'travel', category: 'Travel', text: 'Can I travel to Ella this weekend?', usesHere: false },
  {
    id: 'compare',
    category: 'Comparison',
    text: 'Is Kandy or Ella better for travelling this weekend?',
    usesHere: false,
  },
  {
    id: 'history',
    category: 'Historical',
    text: 'What was the weather like last week?',
    usesHere: true,
    alternative: 'What was the weather like in Kandy, Sri Lanka last week?',
  },
  {
    id: 'packing',
    category: 'Packing',
    text: 'What should I pack for Nuwara Eliya this weekend?',
    usesHere: false,
  },
] as const;
export function getStarters(hasSelectedLocation: boolean) {
  return starters.map(({ id, category, text, usesHere, ...rest }) => {
    const label = !hasSelectedLocation && 'alternative' in rest ? rest.alternative : text;
    return { id, category, label, text: label, usesHere: hasSelectedLocation && usesHere };
  });
}
