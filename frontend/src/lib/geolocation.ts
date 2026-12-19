export type GeolocationErrorCode =
  'unsupported' | 'denied' | 'unavailable' | 'timeout' | 'insecure-context';

export class GeolocationError extends Error {
  constructor(readonly code: GeolocationErrorCode) {
    super(code);
    this.name = 'GeolocationError';
  }
}

const unsupported = "Your browser doesn't support location access here.";
const messages: Record<GeolocationErrorCode, string> = {
  unsupported,
  'insecure-context': unsupported,
  denied:
    'Location permission was blocked. You can search for a place instead, or allow location access in your browser’s site settings.',
  timeout: "Couldn't get your location in time. Please try again.",
  unavailable: "Your device couldn't determine its location.",
};

export function geolocationMessage(error: unknown) {
  return messages[error instanceof GeolocationError ? error.code : 'unavailable'];
}

export async function permissionDenied() {
  try {
    return (await navigator.permissions?.query({ name: 'geolocation' }))?.state === 'denied';
  } catch {
    return false;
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

export function getCurrentPosition(): Promise<{ latitude: number; longitude: number }>;
export function getCurrentPosition(options: {
  includeAccuracy: true;
}): Promise<{ latitude: number; longitude: number; accuracy: number }>;
export async function getCurrentPosition(options?: {
  includeAccuracy: true;
}): Promise<{ latitude: number; longitude: number; accuracy?: number }> {
  checkGeolocationSupport();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new GeolocationError('timeout')), timeout);
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords: { latitude, longitude, accuracy } }) => {
          clearTimeout(timer);
          resolve({ latitude, longitude, ...(options?.includeAccuracy ? { accuracy } : {}) });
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
