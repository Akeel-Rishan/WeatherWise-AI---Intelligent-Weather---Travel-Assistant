import 'dotenv/config';

import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { env } from '../src/config/env.js';
import {
  chatBody,
  chatPlace,
  type ChatBody,
  type Clarification,
} from '../src/modules/ai/chat/chat.schemas.js';
import { createChatService } from '../src/modules/ai/chat/chat.service.js';
import { getLlmProvider } from '../src/modules/ai/llm/factory.js';
import { aiTools } from '../src/modules/ai/tools/index.js';
import { AppError } from '../src/utils/AppError.js';
import { prisma } from '../src/db/prisma.js';

async function main() {
  const { values } = parseArgs({
    options: { debug: { type: 'boolean' }, now: { type: 'string' } },
  });
  const pinned = values.now === undefined ? undefined : new Date(values.now);
  if (pinned && !Number.isFinite(pinned.getTime()))
    throw new Error('Use an ISO datetime for --now.');
  const service = createChatService({
    config: env,
    provider: getLlmProvider(),
    tools: aiTools,
    now: () => pinned ?? new Date(),
  });
  const terminal = Boolean(stdin.isTTY && stdout.isTTY);
  const cli = createInterface({ input: stdin, output: stdout, terminal, prompt: 'weather> ' });
  let context: NonNullable<ChatBody['context']> = { unit: 'celsius' };
  let sessionId: string | undefined;
  let clarification: Clarification | null = null;
  let debug = values.debug ?? false;
  const controller = new AbortController();
  cli.on('SIGINT', () => {
    controller.abort();
    cli.close();
  });
  stdout.write(
    'WeatherWise AI. Commands: /unit c|f, /here name|lat|lon|timezone|country, /choose n, /new, /debug, /quit\n',
  );
  if (terminal) cli.prompt();
  for await (const line of cli) {
    let message = line.trim(),
      locationChoice: ChatBody['locationChoice'];
    try {
      if (!message) continue;
      if (message === '/quit') break;
      if (message === '/new') {
        if (sessionId) service.delete(sessionId);
        sessionId = undefined;
        clarification = null;
        stdout.write('New chat.\n');
        continue;
      }
      if (message === '/debug') {
        debug = !debug;
        stdout.write('Debug ' + (debug ? 'on' : 'off') + '.\n');
        continue;
      }
      const unit = /^\/unit\s+([cf])$/i.exec(message);
      if (unit) {
        context = { ...context, unit: unit[1].toLowerCase() === 'f' ? 'fahrenheit' : 'celsius' };
        continue;
      }
      if (message.startsWith('/here ')) {
        const [name, lat, lon, timezone, countryCode] = message
          .slice(6)
          .replace(/^"|"$/g, '')
          .split('|');
        context = {
          ...context,
          selectedLocation: chatPlace.parse({
            name,
            latitude: lat ? Number(lat) : NaN,
            longitude: lon ? Number(lon) : NaN,
            timezone: timezone || undefined,
            countryCode: countryCode || undefined,
          }),
        };
        stdout.write('Selected location updated.\n');
        continue;
      }
      const chosen = /^\/choose\s+(\d+)$/.exec(message);
      if (chosen) {
        const option = clarification?.options[Number(chosen[1]) - 1];
        if (!option) {
          stdout.write('Choose an option from the previous reply.\n');
          continue;
        }
        locationChoice = {
          name: option.name.text,
          latitude: option.latitude,
          longitude: option.longitude,
        };
        message = 'Use that place for my previous weather question.';
      } else if (message.startsWith('/')) {
        stdout.write('Unknown command.\n');
        continue;
      }
      const input = chatBody.parse({ message, context, sessionId, locationChoice });
      const response = await service.begin(input, { ip: 'cli', signal: controller.signal }).run();
      sessionId = response.sessionId;
      clarification = response.clarification;
      stdout.write(response.reply.text + '\n');
      if (clarification)
        stdout.write(
          clarification.options
            .map((option, i) => '/choose ' + (i + 1) + ' · ' + option.displayName.text)
            .join('\n') + '\n',
        );
      if (debug)
        stdout.write(
          JSON.stringify({
            mode: response.mode,
            degradedReason: response.degradedReason,
            usage: response.usage,
            tools: response.toolsUsed.map((item) => item.name),
            grounding: response.grounding,
          }) + '\n',
        );
    } catch (error) {
      if (controller.signal.aborted) break;
      stdout.write(
        (error instanceof AppError
          ? error.message
          : 'The command or message could not be processed.') + '\n',
      );
    } finally {
      if (terminal) cli.prompt();
    }
  }
  cli.close();
}
main()
  .catch((error: unknown) => {
    console.error(error instanceof AppError ? error.message : 'The interactive CLI failed.');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
