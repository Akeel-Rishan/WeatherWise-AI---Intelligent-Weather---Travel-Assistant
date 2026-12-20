import { z } from 'zod';
import { env } from '../../config/env.js';
import type { ValidatedHandler } from '../../middleware/validate.js';
import { sendSuccess } from '../../utils/response.js';
import { getAiStatus } from './ai.service.js';
import { aiTools } from './tools/index.js';
import { textField } from './tools/schemas.js';
import type { ToolContext } from './tools/types.js';
import type { RequestHandler } from 'express';

export const status: RequestHandler = (_req, res) => {
  sendSuccess(res, getAiStatus());
};
export const declarations: RequestHandler = (_req, res) => {
  sendSuccess(res, aiTools.list());
};

const timeZone = z
  .string()
  .max(100)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, 'Use a recognized time zone');

export const defaultLocationSchema = z.strictObject({
  name: textField(120, 'Selected place display name'),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timezone: timeZone.optional(),
  countryCode: z
    .string()
    .regex(/^[a-z]{2}$/i)
    .optional(),
});
export const devToolRequest = {
  params: z.object({ name: z.string().min(1).max(80) }),
  body: z.strictObject({
    args: z.unknown(),
    context: z
      .strictObject({
        unit: z.enum(['celsius', 'fahrenheit']).optional(),
        defaultLocation: defaultLocationSchema.optional(),
        nowIso: z.iso.datetime({ offset: true }).optional(),
      })
      .optional(),
  }),
};

export function localToolContext(
  name: string,
  args: unknown,
  context: z.output<typeof devToolRequest.body>['context'] = {},
): ToolContext {
  const now = context.nowIso ? new Date(context.nowIso) : new Date();
  if (!Number.isFinite(now.getTime())) throw new Error('Invalid clock');
  // The development caller is the source of the ID. A future model caller has to supply its own trusted allow-list.
  const id =
    name === 'getSavedWeather' ? z.object({ id: z.uuid() }).safeParse(args).data?.id : undefined;
  return {
    unit: context.unit ?? 'celsius',
    defaultLocation: context.defaultLocation,
    now: () => now,
    budget: { remaining: env.AI_MAX_TOOL_CALLS_PER_REQUEST },
    locale: 'en',
    savedRecordIds: id ? new Set([id]) : undefined,
  };
}

export const execute: ValidatedHandler<typeof devToolRequest> = async (_req, res) => {
  const {
    params: { name },
    body: { args, context },
  } = res.locals.validated;
  const controller = new AbortController();
  const abort = () => controller.abort();
  res.once('close', abort);
  try {
    const result = await aiTools.execute(name, args, {
      ...localToolContext(name, args, context),
      signal: controller.signal,
    });
    res.json(result);
  } finally {
    res.off('close', abort);
  }
};
