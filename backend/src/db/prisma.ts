import { PrismaPg } from '@prisma/adapter-pg';

import { env } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { logger } from '../utils/logger.js';

function createClient() {
  const development = env.NODE_ENV === 'development';
  const adapter = new PrismaPg({
    connectionString: env.DATABASE_URL,
    max: env.DATABASE_POOL_MAX,
    connectionTimeoutMillis: env.NODE_ENV === 'production' ? 12_000 : 1_500,
    idleTimeoutMillis: 30_000,
  });
  const client = new PrismaClient({
    adapter,
    log: development ? [{ level: 'query', emit: 'event' }] : [],
  });

  if (development) {
    client.$on('query', (event) => {
      logger.debug({ durationMs: event.duration }, 'Database query completed');
    });
  }

  return client;
}

const shared = globalThis as typeof globalThis & {
  weatherwisePrisma?: ReturnType<typeof createClient>;
};

export const prisma = shared.weatherwisePrisma ?? createClient();

if (env.NODE_ENV !== 'production') {
  shared.weatherwisePrisma = prisma;
}
