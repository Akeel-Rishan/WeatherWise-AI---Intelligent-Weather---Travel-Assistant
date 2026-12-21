# About WeatherWise AI

`/about` is a static Next.js Server Component. Its status card reuses the existing health and AI-status queries. The desktop contents list keeps native anchors visible before its optional intersection observer runs.

## Update the content

Edit [frontend/src/content/about.ts](../frontend/src/content/about.ts). Product copy, capability routes, developer details, partner attribution, provider credits, privacy wording, and limitations live there. App version is imported from the frontend package manifest using the repository’s existing JSON module support.

Use `[[FILL: Field name]]` for missing supplied content. A development notice lists pending fields. Production rendering omits unresolved description text. The PM Accelerator card uses a concise summary of the supplied LinkedIn description and links to its source. Enter future description updates as plain text and separate paragraphs with blank lines. The supplied spelling and casing of the developer’s university and programme are preserved.

Run `npm run check:about` from `frontend/` to validate required content and HTTPS URL literals. The command exits with status 1 while fields remain unfilled. `npm run build` prints a warning locally and enforces the check when `CI` or `VERCEL` is set. The test suite exercises both the complete and incomplete cases. API documentation uses `NEXT_PUBLIC_API_URL` when it points to HTTPS or an HTTP loopback address for local development. The link is omitted if the setting is missing or invalid.

The repository contains no copy of PRD section 21, so the pitch describes the implemented workflows. The capabilities list contains seven links across the described feature areas, with a second History link to Saved records.

## Installed technologies

The About page only lists what is installed and implemented. Package tests check frontend and backend dependencies and dev dependencies. Route checks use [the navigation route list](../frontend/src/config/navigation.ts).

| Area                 | Technology                  | Manifest entry or implementation                                                                         |
| -------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------- |
| Frontend             | Next.js                     | `frontend.dependencies.next`                                                                             |
| Frontend             | React                       | `frontend.dependencies.react`                                                                            |
| Frontend and backend | TypeScript                  | Both `devDependencies.typescript` entries                                                                |
| Frontend             | Tailwind CSS                | `frontend.devDependencies.tailwindcss`                                                                   |
| Frontend             | shadcn/ui                   | `frontend.dependencies.radix-ui` and local shadcn/ui components configured in `frontend/components.json` |
| Frontend             | Lucide                      | `frontend.dependencies.lucide-react`                                                                     |
| Frontend             | Zustand                     | `frontend.dependencies.zustand`                                                                          |
| Frontend             | TanStack Query              | `frontend.dependencies.@tanstack/react-query`                                                            |
| Frontend             | Recharts                    | `frontend.dependencies.recharts`                                                                         |
| Frontend and backend | Zod                         | Both `dependencies.zod` entries                                                                          |
| Frontend             | next-themes                 | `frontend.dependencies.next-themes`                                                                      |
| Backend              | Node.js                     | `backend.engines.node` and Node-based start scripts                                                      |
| Backend              | Express                     | `backend.dependencies.express`                                                                           |
| Backend              | Prisma                      | `backend.dependencies.@prisma/client`, `@prisma/adapter-pg`, and `devDependencies.prisma`                |
| Backend              | PostgreSQL                  | `backend.dependencies.pg` and the Prisma datasource                                                      |
| Backend              | OpenAPI and Swagger UI      | `backend.dependencies.@asteasolutions/zod-to-openapi` and `swagger-ui-express`                           |
| Backend              | Pino                        | `backend.dependencies.pino` and `pino-http`                                                              |
| Backend              | Helmet                      | `backend.dependencies.helmet`                                                                            |
| AI                   | Google Gemini API           | `backend.dependencies.@google/genai` and the provider interface                                          |
| Data                 | Open-Meteo                  | Existing forecast, archive, and location HTTP providers                                                  |
| Maps                 | Google Maps JavaScript API  | `frontend.dependencies.@vis.gl/react-google-maps` and the existing map loader                            |
| Data                 | OpenStreetMap and Nominatim | Place data from the existing Nominatim HTTP provider                                                     |
| Quality              | Vitest                      | Both `devDependencies.vitest` entries                                                                    |
| Quality              | Testing Library             | `frontend.devDependencies.@testing-library/react`, `user-event`, and `jest-dom`                          |
| Quality              | Supertest                   | `backend.devDependencies.supertest`                                                                      |

The map renders Google Maps. OpenStreetMap attribution covers place data retrieved through Nominatim.

## Privacy verification

| Statement                                                                                                                 | Code evidence                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| History belongs to the shared server and has no account scope.                                                            | [History routes](../backend/src/modules/history/history.routes.ts), [repository](../backend/src/modules/history/history.repository.ts), and [Prisma models](../backend/prisma/schema.prisma).                                                                                                                                                                                                                                             |
| Browser geolocation starts through a user action.                                                                         | [Location hook](../frontend/src/hooks/use-geolocate.ts) and [map locate hook](../frontend/src/hooks/use-map-locate.ts) call [browser geolocation](../frontend/src/lib/geolocation.ts) from their locate actions.                                                                                                                                                                                                                          |
| Weather and place lookups round coordinates. The server caches lookup data and stores coordinates in saved records.       | [Weather forecast service](../backend/src/modules/weather/weather.service.ts) uses two-decimal forecast cells. [Reverse lookup service](../backend/src/modules/locations/locations.service.ts) uses four decimals. [History repository](../backend/src/modules/history/history.repository.ts) persists records.                                                                                                                           |
| Browser location and preferences are kept locally.                                                                        | The [location](../frontend/src/stores/location-store.ts), [unit settings](../frontend/src/stores/settings-store.ts), [sidebar](../frontend/src/stores/ui-store.ts), and [packing](../frontend/src/stores/packing-store.ts) stores use `weatherwise-location`, `weatherwise-settings`, `weatherwise-ui`, and `ww-packing-v1`. The [provider](../frontend/src/components/providers.tsx) uses the installed next-themes default `theme` key. |
| The assistant and record filters use per-tab session storage.                                                             | [Chat store](../frontend/src/stores/chat-store.ts) uses `ww-chat-v1`. [History list state](../frontend/src/hooks/use-history-list-state.ts) uses `weatherwise-saved-records-list`.                                                                                                                                                                                                                                                        |
| Server chat context is temporary.                                                                                         | The [in-memory session store](../backend/src/modules/ai/chat/session-store.ts) expires idle sessions using the [environment setting](../backend/src/config/env.ts), which defaults to 30 minutes. The same configuration limits model history to six recent turns by default.                                                                                                                                                             |
| Gemini can receive the message, recent chat context, and selected tool results. Saved notes can accompany record lookups. | [Chat orchestration](../backend/src/modules/ai/chat/orchestrator.ts), [saved-weather tool](../backend/src/modules/ai/tools/get-saved-weather.tool.ts), and [record compaction](../backend/src/modules/ai/lib/compact.ts).                                                                                                                                                                                                                 |
| Dashboard and trip summaries send reduced data.                                                                           | [Dashboard summary prompt](../backend/src/modules/ai/summary/summary-prompt.ts) and [trip overview facts](../backend/src/modules/travel/overview/facts.ts) construct bounded forecast facts without sending place names or coordinates.                                                                                                                                                                                                   |
| Settings → Reset local data resets unit, layout, motion and shortcut settings.                                                           | [Settings menu](../frontend/src/components/layout/settings-menu.tsx) resets and clears those two stores. The page explains browser site-data controls and separate saved-record deletion.                                                                                                                                                                                                                                                 |

## Test coverage and checks

Frontend tests cover structured content, routes and dependencies, URL formatting, warning visibility, partner paragraph escaping, external link attributes, status fallbacks, headings, and the Dashboard credits link. The development states page can toggle between the published summary and a missing-content fixture, and includes example status branches. Tests use local fixtures and mocked query hooks.

## Local verification

Frontend lint, tests, and the production build passed. The CI prebuild and standalone content check pass with the PM Accelerator summary in place.

| Production Lighthouse | Accessibility | Best Practices | SEO |     LCP | CLS |
| --------------------- | ------------: | -------------: | --: | ------: | --: |
| Mobile                |           100 |            100 | 100 | 1.069 s |   0 |
| Desktop               |           100 |            100 | 100 | 0.303 s |   0 |

The production build manifest shows one additional About route chunk, 32.1 kB raw or 9.9 kB gzip, beyond the shared app entry. The initial HTML references 18 modern JavaScript files totaling 959.7 kB raw or 301.2 kB gzip, including the shared Next.js runtime and app shell. These gzip sizes come from the build files.

Chrome showed one main heading and no page overflow at 320, 375, 600, 768, 1024, 1280, and 1440 px in either theme. The skip link received the first Tab. Enter on the Privacy contents link selected the anchor and highlighted its entry. Print emulation hid the topbar and showed the external link URLs. The isolated browser session exercised offline mode, blocked API access, and the fallback status. An isolated backend process with no Gemini key returned an unavailable AI status. Development showed the pending-content notice. The production page omitted it.

Both GitHub URLs and the other public URLs returned HTTP 200 after redirects in HEAD checks. LinkedIn returned HTTP 999, so its in-browser availability still needs a manual check.
