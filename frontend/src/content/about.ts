import { version } from '../../package.json';

export const PRODUCT = {
  name: 'WeatherWise AI',
  tagline: 'Know the Weather. Plan Smarter. Travel Better.',
  summary:
    'Check the weather, compare destinations, and plan around the forecast. Get practical explanations based on local readings.',
  pitch:
    'See which hours suit an outdoor activity, compare the same dates across destinations, and turn a forecast into a day-by-day itinerary with a packing checklist. Historical records let you revisit and export the weather you saved.',
  version,
} as const;

export const CAPABILITIES = [
  {
    id: 'weather',
    title: 'Real-time weather',
    description:
      'See local conditions, hourly readings, and a daily forecast for the place you select.',
    href: '/',
    iconKey: 'weather',
  },
  {
    id: 'assistant',
    title: 'AI assistant',
    description:
      'Ask weather and travel questions in everyday language and see the forecast details behind the reply.',
    href: '/assistant',
    iconKey: 'assistant',
  },
  {
    id: 'trip',
    title: 'Travel and trip planning',
    description:
      'Build a weather-aware itinerary with morning, afternoon, and evening ideas and a packing checklist.',
    href: '/travel-planner/trip',
    iconKey: 'trip',
  },
  {
    id: 'activities',
    title: 'Activity suitability',
    description:
      'Find promising times for an outdoor activity and see which weather factors affect the score.',
    href: '/travel-planner',
    iconKey: 'activities',
  },
  {
    id: 'compare',
    title: 'Destination comparison',
    description:
      'Compare up to five places for the same activity and dates, with scores and trade-offs.',
    href: '/travel-planner/compare',
    iconKey: 'compare',
  },
  {
    id: 'history',
    title: 'Historical weather',
    description: 'Explore past weather and save, edit, or export records.',
    href: '/history',
    secondary: { href: '/history/saved', label: 'Saved records' },
    iconKey: 'history',
  },
  {
    id: 'map',
    title: 'Interactive map',
    description: 'Explore locations on the map, drop a pin, and see the weather at that point.',
    href: '/map',
    iconKey: 'map',
  },
] as const;

export const HOW_IT_WORKS = [
  { title: 'Ask', text: 'Ask a question in everyday language or start from the dashboard.' },
  { title: 'Resolve', text: 'Identify the place and interpret dates in its local time.' },
  {
    title: 'Retrieve',
    text: 'Use approved read-only tools to look up forecasts and historical readings.',
  },
  {
    title: 'Compute',
    text: 'Calculate scores, rankings, and packing lists using forecast data and consistent rules.',
  },
  { title: 'Explain', text: 'Turn the results into a plain-language explanation.' },
  {
    title: 'Verify',
    text: 'Check figures against the retrieved data and check times in dashboard and trip summaries. If AI is unavailable, answer from the data directly.',
  },
] as const;

export const DESIGN_PRINCIPLES = [
  'Base weather answers on retrieved readings.',
  'Use deterministic rules for calculations.',
  'Communicate uncertainty and forecast limits.',
  'Use approved, read-only tools.',
  'Keep data-based answers available when AI fails.',
] as const;

export const DEVELOPER = {
  fullName: 'Mohamed Rishan Akeel',
  university: 'University of Moratuwa',
  programme: 'Bsc(Hons) Information Technology',
  github: { handle: 'Akeel-Rishan', url: 'https://github.com/Akeel-Rishan' },
  repo: 'https://github.com/Akeel-Rishan/WeatherWise-AI---Intelligent-Weather---Travel-Assistant',
  role: 'Developer',
} as const;

export const PM_ACCELERATOR = {
  name: 'PM Accelerator',
  description:
    'Product Manager Accelerator helps aspiring and experienced product managers develop their skills and advance their careers. Its programmes include job-search coaching, mock interviews, résumé reviews, hands-on AI product development, and leadership training.',
  linkedinUrl: 'https://www.linkedin.com/school/pmaccelerator/home/',
  attributionText: 'Source: PM Accelerator on LinkedIn',
} as const;

type TechItem = { name: string; purpose: string; url: string } & (
  { pkg: string; scope: 'frontend' | 'backend' } | { pkg?: never; scope?: never }
);
type TechGroup = { id: string; title: string; items: readonly TechItem[] };

export const TECH_STACK = [
  {
    id: 'frontend',
    title: 'Frontend',
    items: [
      {
        name: 'Next.js',
        purpose: 'App Router and server-rendered pages',
        url: 'https://nextjs.org',
        pkg: 'next',
        scope: 'frontend',
      },
      {
        name: 'React',
        purpose: 'Interactive interface components',
        url: 'https://react.dev',
        pkg: 'react',
        scope: 'frontend',
      },
      {
        name: 'TypeScript',
        purpose: 'Type checking across the app and API',
        url: 'https://www.typescriptlang.org',
        pkg: 'typescript',
        scope: 'frontend',
      },
      {
        name: 'Tailwind CSS',
        purpose: 'Layout, responsive styles, and design tokens',
        url: 'https://tailwindcss.com',
        pkg: 'tailwindcss',
        scope: 'frontend',
      },
      {
        name: 'shadcn/ui',
        purpose: 'Local UI components built on Radix primitives',
        url: 'https://ui.shadcn.com',
        pkg: 'radix-ui',
        scope: 'frontend',
      },
      {
        name: 'Lucide',
        purpose: 'Interface icons',
        url: 'https://lucide.dev',
        pkg: 'lucide-react',
        scope: 'frontend',
      },
      {
        name: 'Zustand',
        purpose: 'Location, settings, chat, and checklist state',
        url: 'https://zustand.docs.pmnd.rs',
        pkg: 'zustand',
        scope: 'frontend',
      },
      {
        name: 'TanStack Query',
        purpose: 'API requests, caching, and refresh',
        url: 'https://tanstack.com/query',
        pkg: '@tanstack/react-query',
        scope: 'frontend',
      },
      {
        name: 'Recharts',
        purpose: 'Forecast and comparison charts',
        url: 'https://recharts.org',
        pkg: 'recharts',
        scope: 'frontend',
      },
      {
        name: 'Zod',
        purpose: 'Validates inputs and response data in both projects',
        url: 'https://zod.dev',
        pkg: 'zod',
        scope: 'frontend',
      },
      {
        name: 'next-themes',
        purpose: 'Light, dark, and system appearance',
        url: 'https://github.com/pacocoursey/next-themes',
        pkg: 'next-themes',
        scope: 'frontend',
      },
    ],
  },
  {
    id: 'backend',
    title: 'Backend',
    items: [
      { name: 'Node.js', purpose: 'JavaScript runtime for the API', url: 'https://nodejs.org' },
      {
        name: 'Express',
        purpose: 'HTTP routes and middleware',
        url: 'https://expressjs.com',
        pkg: 'express',
        scope: 'backend',
      },
      {
        name: 'Prisma',
        purpose: 'Database access and migrations',
        url: 'https://www.prisma.io',
        pkg: '@prisma/client',
        scope: 'backend',
      },
      {
        name: 'PostgreSQL',
        purpose: 'Stores shared weather history records',
        url: 'https://www.postgresql.org',
        pkg: 'pg',
        scope: 'backend',
      },
      {
        name: 'OpenAPI and Swagger UI',
        purpose: 'API schemas and interactive documentation',
        url: 'https://swagger.io',
        pkg: 'swagger-ui-express',
        scope: 'backend',
      },
      {
        name: 'Pino',
        purpose: 'Structured API logging',
        url: 'https://getpino.io',
        pkg: 'pino',
        scope: 'backend',
      },
      {
        name: 'Helmet',
        purpose: 'HTTP security headers',
        url: 'https://helmetjs.github.io',
        pkg: 'helmet',
        scope: 'backend',
      },
    ],
  },
  {
    id: 'ai',
    title: 'AI',
    items: [
      {
        name: 'Google Gemini API',
        purpose: 'Text generation through a provider-independent interface',
        url: 'https://ai.google.dev',
        pkg: '@google/genai',
        scope: 'backend',
      },
    ],
  },
  {
    id: 'data',
    title: 'Data and maps',
    items: [
      {
        name: 'Open-Meteo',
        purpose: 'Forecasts, archived weather, and place search',
        url: 'https://open-meteo.com',
      },
      {
        name: 'Google Maps JavaScript API',
        purpose: 'Optional interactive basemap and dashboard preview',
        url: 'https://developers.google.com/maps/documentation/javascript/overview',
        pkg: '@vis.gl/react-google-maps',
        scope: 'frontend',
      },
      {
        name: 'OpenStreetMap',
        purpose: 'Default map tiles via Leaflet and place data returned by Nominatim',
        url: 'https://www.openstreetmap.org/copyright',
      },
      {
        name: 'Nominatim',
        purpose: 'Fallback place search and reverse geocoding',
        url: 'https://operations.osmfoundation.org/policies/nominatim/',
      },
    ],
  },
  {
    id: 'quality',
    title: 'Quality',
    items: [
      {
        name: 'Vitest',
        purpose: 'Frontend and backend automated tests',
        url: 'https://vitest.dev',
        pkg: 'vitest',
        scope: 'frontend',
      },
      {
        name: 'Testing Library',
        purpose: 'Interface and interaction tests',
        url: 'https://testing-library.com',
        pkg: '@testing-library/react',
        scope: 'frontend',
      },
      {
        name: 'Supertest',
        purpose: 'HTTP endpoint tests',
        url: 'https://github.com/forwardemail/supertest',
        pkg: 'supertest',
        scope: 'backend',
      },
      {
        name: 'Playwright',
        purpose: 'Browser interaction and responsive layout audits',
        url: 'https://playwright.dev',
        pkg: '@playwright/test',
        scope: 'frontend',
      },
      {
        name: 'axe-core',
        purpose: 'Automated accessibility checks',
        url: 'https://www.deque.com/axe/',
        pkg: '@axe-core/playwright',
        scope: 'frontend',
      },
    ],
  },
] as const satisfies readonly TechGroup[];

type Source = {
  name: string;
  usedFor: string;
  attribution: string;
  url: string;
  licenseLabel?: string;
  licenseUrl?: string;
  note?: string;
};

export const DATA_SOURCES = [
  {
    name: 'Open-Meteo',
    usedFor: 'Forecasts, the historical archive, and primary place search.',
    attribution: 'Weather data by Open-Meteo.com',
    licenseLabel: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    url: 'https://open-meteo.com',
    note: 'The free API is for non-commercial use and has usage limits.',
  },
  {
    name: 'OpenStreetMap contributors',
    usedFor: 'Default basemap tiles and place data used by Nominatim.',
    attribution: '© OpenStreetMap contributors',
    licenseLabel: 'ODbL',
    licenseUrl: 'https://www.openstreetmap.org/copyright',
    url: 'https://www.openstreetmap.org/copyright',
  },
  {
    name: 'Nominatim',
    usedFor:
      'Submitted searches when primary results are insufficient, and reverse geocoding for map pins and location lookups.',
    attribution: 'Nominatim usage policy',
    url: 'https://operations.osmfoundation.org/policies/nominatim/',
  },
  {
    name: 'Google Maps',
    usedFor: 'The interactive basemap and dashboard preview when Google Maps is configured.',
    attribution: 'Google Maps JavaScript API',
    url: 'https://developers.google.com/maps/documentation/javascript/overview',
  },
  {
    name: 'Google Gemini API',
    usedFor: 'Assistant replies and forecast-based summaries.',
    attribution: 'Google Gemini API documentation',
    url: 'https://ai.google.dev',
  },
] as const satisfies readonly [Source, Source, ...Source[]];

export const PRIVACY = [
  {
    id: 'shared-history',
    title: 'Saved history is shared',
    text: 'Anyone using the same WeatherWise AI server can access its saved weather records. The app has no accounts or sign-in. Keep personal and sensitive information out of saved notes.',
  },
  {
    id: 'location',
    title: 'Location and coordinates',
    text: 'The browser asks for your location when you use a location button. Weather, mapping, and place lookups use location data. Coordinates are rounded for weather and place lookups. The server may cache them temporarily, and saved weather records retain their location.',
  },
  {
    id: 'chat',
    title: 'Chat and AI services',
    text: 'Messages go to the server, which keeps recent conversation context in memory for a limited time. The browser also keeps a copy in this tab’s session storage. When Gemini is available, it can receive your message, recent chat context, and relevant tool results. Saved notes can be included when the assistant looks up saved weather records. Dashboard and trip summaries send compact forecast and planning facts.',
  },
  {
    id: 'browser',
    title: 'Data in this browser',
    text: 'This browser stores your selected location, recent locations, temperature unit, theme, sidebar layout, weather effects and shortcut preferences, and packing checklist progress. It also remembers the saved-record list filters in this tab.',
  },
  {
    id: 'reset',
    title: 'Clear local data',
    text: 'Settings → Reset local data restores defaults for the temperature unit, sidebar layout, weather effects and shortcuts. To clear the other browser data, use your browser’s site-data controls. Use Saved records to delete shared history entries.',
  },
] as const;

export const LIMITATIONS = [
  {
    id: 'accessibility',
    title: 'Accessibility',
    text: 'Designed to follow WCAG 2.2 AA guidelines and tested with automated and manual checks; it has not been formally audited. Some third-party map controls have limited accessibility, so the page also provides keyboard-friendly alternatives.',
  },
  {
    id: 'forecasts',
    title: 'Forecast uncertainty',
    text: 'Forecasts describe likely conditions and become less reliable further ahead.',
  },
  {
    id: 'safety',
    title: 'Planning estimates',
    text: 'Suitability scores, packing checklists, and trip plans are planning aids. Check official local weather warnings before making decisions in severe weather.',
  },
  {
    id: 'ai',
    title: 'AI explanations',
    text: 'AI answers can contain mistakes. The app checks figures against tool results and checks times where supported. Qualitative advice can still be incomplete or wrong.',
  },
  {
    id: 'venues',
    title: 'Activity ideas',
    text: 'Trip ideas describe activity types. Specific venues, opening hours, and attraction availability are outside the forecast.',
  },
  {
    id: 'limits',
    title: 'Provider usage limits',
    text: 'Free weather access has usage limits. New readings can be delayed or unavailable when a provider limits requests.',
  },
] as const;

export const ABOUT_SECTIONS = [
  { id: 'capabilities', title: 'What it does' },
  { id: 'how-it-works', title: 'How it works' },
  { id: 'developer', title: 'Developer' },
  { id: 'pm-accelerator', title: 'PM Accelerator' },
  { id: 'technologies', title: 'Technologies used' },
  { id: 'data-sources', title: 'Data sources and acknowledgements' },
  { id: 'privacy', title: 'Privacy and data' },
  { id: 'limitations', title: 'Limitations and good use' },
  { id: 'system-status', title: 'System status' },
] as const;

export function getApiDocsUrl(base = process.env.NEXT_PUBLIC_API_URL) {
  if (!base || /\s/.test(base)) return undefined;
  try {
    const url = new URL(base);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (!(url.protocol === 'https:' || (local && url.protocol === 'http:'))) return undefined;
    if (url.username || url.password || url.search || url.hash) return undefined;
    return base.replace(/\/+$/, '') + '/api/docs';
  } catch {
    return undefined;
  }
}

export const LINKS = { apiDocs: getApiDocsUrl(), repository: DEVELOPER.repo } as const;

export function hasPlaceholders(content: unknown): string[] {
  if (typeof content === 'string') {
    return Array.from(
      content.matchAll(/\[\[FILL:\s*([^\[\]\r\n]+?)\s*\]\]/g),
      ([, field]) => field,
    );
  }
  if (content && typeof content === 'object') {
    return [...new Set(Object.values(content).flatMap(hasPlaceholders))];
  }
  return [];
}

export function filledText(value: string | undefined) {
  return value && !hasPlaceholders(value).length ? value : undefined;
}
