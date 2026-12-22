import type { Server } from 'node:http';

let draining = false;
export function isDraining() {
  return draining;
}

export function installShutdown(
  server: Server,
  disconnect: () => Promise<void>,
  log: {
    info: (details: { signal: string }, text: string) => void;
    error: (text: string) => void;
  },
) {
  function shutdown(signal: string, failed = false) {
    if (failed) process.exitCode = 1;
    if (draining) return;
    draining = true;
    log.info({ signal }, 'Shutting down WeatherWise API');
    const timer = setTimeout(() => process.exit(1), 26_000).unref();
    server.close((error) => {
      void disconnect()
        .catch(() => {
          log.error('Database disconnect failed.');
          process.exitCode = 1;
        })
        .finally(() => {
          if (error) process.exitCode = 1;
          clearTimeout(timer);
        });
    });
  }

  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => shutdown(signal));
  for (const failure of ['unhandledRejection', 'uncaughtException'] as const)
    process.on(failure, () => {
      log.error('Fatal process error: ' + failure);
      shutdown(failure, true);
    });
}
