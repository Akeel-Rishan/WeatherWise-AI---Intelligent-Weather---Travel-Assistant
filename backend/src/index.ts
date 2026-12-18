import 'dotenv/config';

import { createApp, logger } from './app';
import { env } from './config/env';

const server = createApp().listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'WeatherWise API listening');
});

let shuttingDown = false;

function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Shutting down WeatherWise API');

  const timeout = setTimeout(() => {
    logger.error('Graceful shutdown timed out. Closing remaining connections.');
    process.exitCode = 1;
    server.closeAllConnections();
  }, 10_000).unref();

  server.close((error) => {
    clearTimeout(timeout);
    if (error) {
      logger.error({ err: error }, 'Failed to close the server');
      process.exitCode = 1;
    }
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
