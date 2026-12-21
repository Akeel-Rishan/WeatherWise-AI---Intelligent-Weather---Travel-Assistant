import { Writable } from 'node:stream';
import { symbols } from 'pino';
import type { Logger } from 'pino';

export async function captureLogs<Result>(logger: Logger, run: () => Promise<Result>) {
  const previousStream: unknown = Reflect.get(logger, symbols.streamSym);
  const previousLevel = logger.level;
  const output: string[] = [];
  const destination = new Writable({
    write(chunk: Buffer, _encoding, done) {
      output.push(chunk.toString('utf8'));
      done();
    },
  });
  Reflect.set(logger, symbols.streamSym, destination);
  logger.level = 'info';
  try {
    const result = await run();
    const logs = output
      .join('')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    return { result, logs };
  } finally {
    logger.level = previousLevel;
    Reflect.set(logger, symbols.streamSym, previousStream);
    destination.end();
  }
}
