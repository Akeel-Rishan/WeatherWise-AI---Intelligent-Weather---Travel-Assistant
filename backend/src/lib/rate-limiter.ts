export type RequestScheduler = <T>(task: () => Promise<T>) => Promise<T>;

export function createRequestQueue(intervalMs: number): RequestScheduler {
  let tail = Promise.resolve();
  let nextStart = 0;

  return <T>(task: () => Promise<T>) => {
    const scheduled = tail.then(async () => {
      while (performance.now() < nextStart) {
        await new Promise<void>((resolve) =>
          setTimeout(resolve, Math.ceil(nextStart - performance.now())),
        );
      }
      nextStart = performance.now() + intervalMs;
      return task();
    });

    tail = scheduled.then(
      () => undefined,
      () => undefined,
    );
    return scheduled;
  };
}
