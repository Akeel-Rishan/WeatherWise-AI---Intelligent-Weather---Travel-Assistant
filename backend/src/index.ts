import 'dotenv/config';

import { createServer } from 'node:http';

import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './db/prisma.js';
import { logger } from './utils/logger.js';

const server = createServer(
  { headersTimeout: 10_000, requestTimeout: 30_000, keepAliveTimeout: 5_000 },
  createApp(),
);

server.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'WeatherWise API listening');
});

let shuttingDown = false;

function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Shutting down WeatherWise API');

  const timeout = setTimeout(() => {
    logger.fatal('Graceful shutdown timed out.');
    process.exit(1);
  }, 10_000).unref();

  server.close((error) => {
    void finishShutdown(error, timeout);
  });
}

async function finishShutdown(serverError: Error | undefined, timeout: NodeJS.Timeout) {
  if (serverError) {
    logger.error('Failed to close the HTTP server.');
    process.exitCode = 1;
  }

  try {
    await prisma.$disconnect();
    logger.info('Database client disconnected.');
  } catch {
    logger.error('Failed to disconnect the database client.');
    process.exitCode = 1;
  } finally {
    clearTimeout(timeout);
  }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
