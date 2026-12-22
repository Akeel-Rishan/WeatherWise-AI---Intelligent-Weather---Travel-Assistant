import { once } from 'node:events';
import { createServer, type ServerResponse } from 'node:http';
import { afterEach, expect, it, vi } from 'vitest';

const exitCode = process.exitCode;
afterEach(() => {
  vi.restoreAllMocks();
  process.exitCode = exitCode;
});

it.each(['SIGTERM', 'unhandledRejection', 'uncaughtException'] as const)(
  'drains a real HTTP request when the %s handler runs',
  async (event) => {
    vi.resetModules();
    const { installShutdown, isDraining } = await import('./lifecycle.js');
    const signals = vi.spyOn(process, 'once').mockReturnValue(process);
    const failures = vi.spyOn(process, 'on').mockReturnValue(process);
    const log = { info: vi.fn(), error: vi.fn() };
    const disconnect = vi.fn(async () => {});
    let serve: (response: ServerResponse) => void;
    const arrived = new Promise<ServerResponse>((resolve) => {
      serve = resolve;
    });
    const server = createServer((_request, response) => serve(response));
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Expected a local listener.');
    try {
      installShutdown(server, disconnect, log);
      const handler = (event === 'SIGTERM' ? signals : failures).mock.calls.find(
        ([name]) => name === event,
      )?.[1];
      expect(handler).toBeTypeOf('function');
      signals.mockRestore();
      failures.mockRestore();
      const request = fetch(`http://127.0.0.1:${address.port}`, {
        headers: { Connection: 'close' },
      });
      const response = await arrived;
      const closed = once(server, 'close');
      handler?.();
      expect(isDraining()).toBe(true);
      expect(disconnect).not.toHaveBeenCalled();
      expect(process.exitCode).toBe(event === 'SIGTERM' ? exitCode : 1);
      response.end('finished');
      expect(await (await request).text()).toBe('finished');
      await closed;
      expect(disconnect).toHaveBeenCalledOnce();
      if (event !== 'SIGTERM') expect(log.error).toHaveBeenCalledOnce();
    } finally {
      server.closeAllConnections();
      if (server.listening) server.close();
    }
  },
);
