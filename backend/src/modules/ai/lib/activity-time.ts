const dayParts = {
  morning: { from: 5, to: 12 },
  afternoon: { from: 12, to: 17 },
  evening: { from: 17, to: 21 },
  tonight: { from: 17, to: 24 },
};

export function activityDayPart(text: string) {
  const part = text
    .toLowerCase()
    .replaceAll('_', ' ')
    .match(/\b(morning|afternoon|evening|tonight)\b/)?.[1];
  return part as keyof typeof dayParts | undefined;
}

export function activityDayAndHours(when: string) {
  const part = activityDayPart(when);
  if (!part) return { date: when, range: undefined };
  const date = when
    .replaceAll('_', ' ')
    .replace(/\b(?:morning|afternoon|evening|tonight)\b/gi, '')
    .trim()
    .replace(/\bthis$/i, '')
    .trim()
    .replace(/\s+/g, '_');
  return { date: date || 'today', range: dayParts[part] };
}
