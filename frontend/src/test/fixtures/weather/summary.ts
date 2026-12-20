import type { AiSummary } from '@/types/summary';

export const summaryFixture: AiSummary = {
  summary: {
    text: 'Clouds linger through the afternoon, with temperatures reaching 28°C. Keep a rain jacket handy if you head outside.',
  },
  title: 'This afternoon',
  period: 'afternoon',
  tips: [{ id: 'umbrella', kind: 'umbrella', text: 'Carry an umbrella.' }],
  mode: 'ai',
  degradedReason: null,
  grounding: { status: 'verified', claimsChecked: 1, ungroundedCount: 0 },
  basis: {
    localDate: '2026-12-19',
    localTime: '15:00',
    timezone: 'Asia/Colombo',
    fetchedAt: '2026-12-19T09:30:00Z',
    stale: false,
    cached: false,
    source: 'Open-Meteo',
    unit: 'celsius',
    units: {
      temperature: '°C',
      wind: 'km/h',
      precipitation: 'mm',
      pressure: 'hPa',
      visibility: 'km',
    },
  },
  generatedAt: '2026-12-19T09:30:05Z',
};
