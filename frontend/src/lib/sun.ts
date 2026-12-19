import { localIsoToMinutesOfDay } from './local-time';

type SunProgress = {
  phase: 'before-sunrise' | 'day' | 'after-sunset' | 'unknown';
  progress: number | null;
  minutesToSunrise: number | null;
  minutesToSunset: number | null;
};

export function getSunProgress(
  nowLocalIso: string,
  sunriseIso: string | null,
  sunsetIso: string | null,
): SunProgress {
  const date = nowLocalIso.slice(0, 10);
  const now = localIsoToMinutesOfDay(nowLocalIso);
  const rise =
    sunriseIso && sunriseIso.startsWith(date + 'T') ? localIsoToMinutesOfDay(sunriseIso) : null;
  const set =
    sunsetIso && sunsetIso.startsWith(date + 'T') ? localIsoToMinutesOfDay(sunsetIso) : null;
  const noCountdown = { minutesToSunrise: null, minutesToSunset: null };
  if (now === null || rise === null || set === null || set <= rise)
    return { phase: 'unknown', progress: null, ...noCountdown };
  if (now < rise)
    return { phase: 'before-sunrise', progress: 0, ...noCountdown, minutesToSunrise: rise - now };
  if (now >= set) return { phase: 'after-sunset', progress: 1, ...noCountdown };
  return {
    phase: 'day',
    progress: (now - rise) / (set - rise),
    ...noCountdown,
    minutesToSunset: set - now,
  };
}

export function formatDuration(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes < 0) return '—';
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const remainder = total % 60;
  return hours ? `${hours}h ${String(remainder).padStart(2, '0')}m` : `${remainder}m`;
}
