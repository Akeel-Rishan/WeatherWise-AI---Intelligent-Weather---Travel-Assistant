import 'dotenv/config';
import { parseArgs } from 'node:util';
import { z } from 'zod';

import {
  defaultLocationSchema,
  devToolRequest,
  localToolContext,
} from '../src/modules/ai/ai.controller.js';
import { aiTools } from '../src/modules/ai/tools/index.js';
import { resultBytes } from '../src/modules/ai/tools/registry.js';
import { prisma } from '../src/db/prisma.js';
import { logger } from '../src/utils/logger.js';

logger.level = 'silent';

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { unit: { type: 'string' }, now: { type: 'string' }, default: { type: 'string' } },
  });
  if (!positionals[0] || positionals.length > 2) {
    throw new Error(
      'Usage: npm run ai:tool -- <tool> <JSON args> [--unit celsius|fahrenheit] [--now ISO] [--default name|lat|lon|timezone|country]',
    );
  }
  const [name, json = '{}'] = positionals;
  const args: unknown = JSON.parse(json);
  const [place, lat, lon, timezone, countryCode] = values.default?.split('|') ?? [];
  const defaultLocation = values.default
    ? defaultLocationSchema.parse({
        name: place,
        latitude: z.coerce.number().parse(lat || undefined),
        longitude: z.coerce.number().parse(lon || undefined),
        timezone: timezone || undefined,
        countryCode: countryCode || undefined,
      })
    : undefined;
  const { context } = devToolRequest.body.parse({
    args,
    context: { unit: values.unit, nowIso: values.now, defaultLocation },
  });
  const result = await aiTools.execute(name, args, localToolContext(name, args, context));
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  const bytes = resultBytes(result);
  process.stderr.write(bytes + ' bytes, ~' + Math.ceil(bytes / 4) + ' tokens\n');
}
main()
  .catch((error: unknown) => {
    process.stderr.write(
      (error instanceof Error ? error.message : 'The CLI could not complete the lookup.') + '\n',
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
