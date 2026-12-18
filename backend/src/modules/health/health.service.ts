import { READINESS_TIMEOUT_MS } from '../../config/constants.js';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/AppError.js';
import type { LivenessData, ReadinessData } from './health.schemas.js';

export function getLiveness(): LivenessData {
  return {
    status: 'ok',
    service: 'weatherwise-api',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  };
}

export async function getReadiness(): Promise<ReadinessData> {
  const startedAt = performance.now();
  let timer: NodeJS.Timeout | undefined;

  try {
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Database check timed out')), READINESS_TIMEOUT_MS);
    });
    await Promise.race([prisma.$queryRaw`SELECT 1`, timeout]);
    return {
      status: 'ok',
      database: 'up',
      latencyMs: Math.round(performance.now() - startedAt),
    };
  } catch {
    throw AppError.unavailable('The database is unavailable.', { database: 'down' });
  } finally {
    clearTimeout(timer);
  }
}
