import type { Response } from 'express';

export function openEventStream(res: Response, heartbeatMs = 15_000) {
  res.status(200).set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  const heartbeat = setInterval(() => {
    if (!res.destroyed && !res.writableEnded) res.write(': heartbeat\n\n');
  }, heartbeatMs).unref();
  return {
    send(event: string, data: unknown) {
      if (!res.destroyed && !res.writableEnded)
        res.write('event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n');
    },
    close() {
      clearInterval(heartbeat);
      if (!res.destroyed && !res.writableEnded) res.end();
    },
  };
}

export function trackDisconnect(res: Response) {
  const controller = new AbortController();
  const close = () => {
    if (!res.writableEnded) controller.abort();
  };
  res.once('close', close);
  if (res.destroyed) close();
  return { signal: controller.signal, dispose: () => res.off('close', close) };
}
