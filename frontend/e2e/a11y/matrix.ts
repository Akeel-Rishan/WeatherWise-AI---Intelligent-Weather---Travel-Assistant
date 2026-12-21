export const themes = ['light', 'dark'] as const;
export type Theme = (typeof themes)[number];
export const widths = [
  { width: 320, height: 568 },
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
];
export const viewports = process.env.AUDIT_QUICK
  ? widths.filter((item) => [375, 1280].includes(item.width))
  : widths;
export const comparison =
  '/travel-planner/compare?d=6.9271,79.8612,Colombo,,,LK&d=7.2906,80.6337,Kandy,,,LK&activity=sightseeing&when=next_3_days';
export const paths = [
  { id: 'dashboard', path: '/', ready: '[aria-label="Current weather"]' },
  { id: 'assistant', path: '/assistant', ready: 'textarea' },
  { id: 'planner', path: '/travel-planner?activity=cricket', ready: 'main' },
  { id: 'compare', path: comparison, ready: 'main' },
  {
    id: 'trip',
    path: '/travel-planner/trip?d=6.9271,79.8612,Colombo,,,LK&type=sightseeing&when=next_3_days',
    ready: 'main',
  },
  { id: 'map', path: '/map?pin=6.9271,79.8612', ready: 'main' },
  { id: 'history', path: '/history', ready: 'main' },
  { id: 'saved', path: '/history/saved', ready: 'main' },
  { id: 'record', path: '/history/saved/seed', ready: 'main' },
  { id: 'about', path: '/about', ready: '#about-print-root' },
  { id: '404', path: '/a11y-missing-page', ready: 'body' },
  { id: 'states', path: '/dev/states', ready: 'main' },
] as const;
export type RouteId = (typeof paths)[number]['id'];
