import { version } from '../../../package.json';

export const dynamic = 'force-static';

export function GET() {
  return Response.json(
    {
      version,
      commit: process.env.NEXT_PUBLIC_COMMIT_SHA || 'dev',
      builtAt: process.env.NEXT_PUBLIC_BUILT_AT || new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
