import 'dotenv/config';
import { createServer } from 'node:http';
import { createApp } from './app.js';
import { env, productionWarnings } from './config/env.js';
import { buildInfo } from './config/build-info.js';
import { prisma } from './db/prisma.js';
import { installShutdown } from './lib/lifecycle.js';
import { logger } from './utils/logger.js';

const server = createServer(
  { headersTimeout: 10_000, requestTimeout: 30_000, keepAliveTimeout: 5_000 },
  createApp(),
);

installShutdown(server, () => prisma.$disconnect(), logger);
for (const warning of productionWarnings) logger.warn(warning);
server.listen(env.PORT, '0.0.0.0', () => {
  logger.info(
    {
      port: env.PORT,
      commit: buildInfo.commit,
      instance: process.env.RENDER_INSTANCE_ID ?? 'local',
    },
    'WeatherWise API listening',
  );
});
