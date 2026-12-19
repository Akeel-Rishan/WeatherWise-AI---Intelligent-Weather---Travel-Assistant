export type GeolocationErrorCode =
  'unsupported' | 'denied' | 'unavailable' | 'timeout' | 'insecure-context';

export class GeolocationError extends Error {
  constructor(readonly code: GeolocationErrorCode) {
    super(code);
    this.name = 'GeolocationError';
  }
}

const timeout = 10_000;
const positionErrors = { 1: 'denied', 2: 'unavailable', 3: 'timeout' } as const;

export function checkGeolocationSupport(): void {
  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    throw new GeolocationError('insecure-context');
  }
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new GeolocationError('unsupported');
  }
}

export async function getCurrentPosition(): Promise<{ latitude: number; longitude: number }> {
  checkGeolocationSupport();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new GeolocationError('timeout')), timeout);
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords: { latitude, longitude } }) => {
          clearTimeout(timer);
          resolve({ latitude, longitude });
        },
        ({ code }) => {
          clearTimeout(timer);
          const reason =
            code === 1 || code === 2 || code === 3 ? positionErrors[code] : 'unavailable';
          reject(new GeolocationError(reason));
        },
        { enableHighAccuracy: false, maximumAge: 300_000, timeout },
      );
    } catch {
      clearTimeout(timer);
      reject(new GeolocationError('unavailable'));
    }
  });
}
