import { publicOrigin } from './validate-env.mjs';

export function securityHeaders(source = process.env) {
  const api = publicOrigin(source.NEXT_PUBLIC_API_URL) ?? 'http://localhost:4000';
  const tile = source.NEXT_PUBLIC_MAP_TILE_URL
    ? publicOrigin(source.NEXT_PUBLIC_MAP_TILE_URL.replace(/^(https?:\/\/[^/]+).*$/u, '$1'))
    : 'https://tile.openstreetmap.org';
  const google = Boolean(source.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim());
  const map = google ? ['https://*.googleapis.com', 'https://*.gstatic.com'] : [];
  const policy = {
    'default-src': ["'self'"],
    'script-src': ["'self'", "'unsafe-inline'", ...(google ? [...map, "'unsafe-eval'"] : [])],
    'style-src': ["'self'", "'unsafe-inline'", ...(google ? ['https://fonts.googleapis.com'] : [])],
    'img-src': [
      "'self'",
      'data:',
      'blob:',
      tile,
      ...map,
      ...(google ? ['https://*.google.com', 'https://*.googleusercontent.com'] : []),
    ],
    'font-src': ["'self'", 'data:', ...(google ? ['https://fonts.gstatic.com'] : [])],
    'connect-src': ["'self'", api, ...map, ...(google ? ['https://*.google.com'] : [])],
    ...(google ? { 'worker-src': ["'self'", 'blob:'], 'frame-src': ['https://*.google.com'] } : {}),
    'frame-ancestors': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'object-src': ["'none'"],
  };
  return [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Frame-Options', value: 'DENY' },
    {
      key: 'Permissions-Policy',
      value: 'geolocation=(self), camera=(), microphone=(), payment=()',
    },
    {
      key: 'Content-Security-Policy-Report-Only',
      value: Object.entries(policy)
        .map(([directive, values]) => [directive, ...values.filter(Boolean)].join(' '))
        .join('; '),
    },
    ...(source.VERCEL_ENV && source.VERCEL_ENV !== 'production'
      ? [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]
      : []),
  ];
}
