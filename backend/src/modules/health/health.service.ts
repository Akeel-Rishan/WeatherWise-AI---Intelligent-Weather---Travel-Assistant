import { buildInfo } from '../../config/build-info.js';
import { env } from '../../config/env.js';
import { isDraining } from '../../lib/lifecycle.js';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/AppError.js';
import type { LivenessData, ReadinessData } from './health.schemas.js';

export function getLiveness(): LivenessData {
  return {
    status: 'ok',
    service: 'weatherwise-api',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    ...buildInfo,
  };
}

export async function getReadiness(): Promise<ReadinessData> {
  if (isDraining()) throw AppError.unavailable('The server is shutting down.');
  const startedAt = performance.now();
  let timer: NodeJS.Timeout | undefined;

  try {
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error('Database check timed out')),
        env.READINESS_DB_TIMEOUT_MS,
      );
    });
    await Promise.race([prisma.$queryRaw`SELECT 1`, timeout]);
    const latencyMs = Math.round(performance.now() - startedAt);
    return {
      status: 'ok',
      database: 'up',
      latencyMs,
      databaseTiming: { latencyMs },
    };
  } catch {
    throw AppError.unavailable('The database is unavailable.', { database: 'down' });
  } finally {
    clearTimeout(timer);
  }
}
