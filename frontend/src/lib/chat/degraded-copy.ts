import type { ChatResponse } from '@/types/chat';
export function getDegradedNotice(
  mode: ChatResponse['mode'],
  reason: ChatResponse['degradedReason'],
  grounding: ChatResponse['grounding']['status'],
) {
  if (mode === 'blocked')
    return {
      tone: 'neutral',
      title: 'Weather and trip planning',
      text: 'I can only help with weather and trip-planning questions.',
    } as const;
  if (reason === 'grounding_failed' || (mode === 'ai' && grounding === 'unverified'))
    return {
      tone: 'info',
      title: 'Exact figures from the forecast',
      text: "I couldn't fully verify a written answer, so these are the figures straight from the data.",
    } as const;
  if (mode === 'fallback')
    return {
      tone: 'info',
      title: 'AI assistant temporarily unavailable',
      text: 'Showing the latest weather data directly. Try again in a moment for a more personalised answer.',
    } as const;
  return null;
}
