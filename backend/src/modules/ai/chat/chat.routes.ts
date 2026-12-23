import { Router, type ErrorRequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../../../config/env.js';
import {
  commonErrors,
  errorEnvelope,
  jsonResponse,
  openApiRegistry,
  successEnvelope,
} from '../../../docs/openapi.js';
import { validate } from '../../../middleware/validate.js';
import { AppError } from '../../../utils/AppError.js';
import { chatRequest, deleteChat, deleteRequest, postChat, streamChat } from './chat.controller.js';
import { chatBody, chatResponse } from './chat.schemas.js';

export function createChatRouter(max = env.AI_CHAT_RATE_LIMIT_MAX) {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 60_000,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError('RATE_LIMITED', 'Too many requests. Try again later.')),
  });
  router.use(
    ['/chat', '/sessions'],
    (_req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    },
    limiter,
  );
  router.post('/chat', validate(chatRequest), postChat);
  router.post('/chat/stream', validate(chatRequest), streamChat);
  router.delete('/sessions/:id', validate(deleteRequest), deleteChat);
  const retryHeader: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (
      error instanceof AppError &&
      (error.code === 'RATE_LIMITED' || error.code === 'AI_RATE_LIMITED')
    ) {
      const detail = z
        .object({ retryAfterSeconds: z.number().int().nonnegative() })
        .safeParse(error.details).data;
      if (detail && !res.headersSent) res.set('Retry-After', String(detail.retryAfterSeconds));
    }
    next(error);
  };
  router.use(retryHeader);
  return router;
}

const errorResponses = {
  400: commonErrors[400],
  404: commonErrors[404],
  409: jsonResponse('Another turn is in flight for this session.', errorEnvelope),
  429: commonErrors[429],
  502: commonErrors[502],
  503: commonErrors[503],
  504: commonErrors[504],
};
const body = {
  content: {
    'application/json': {
      schema: chatBody,
      example: { message: 'Will it rain in Colombo today?' },
    },
  },
};
openApiRegistry.registerPath({
  method: 'post',
  path: '/api/ai/chat',
  summary: 'Send a chat message',
  tags: ['AI'],
  request: { body },
  responses: {
    200: jsonResponse('Grounded weather reply or fallback', successEnvelope(chatResponse)),
    ...errorResponses,
  },
});
openApiRegistry.registerPath({
  method: 'post',
  path: '/api/ai/chat/stream',
  summary: 'Stream chat progress',
  tags: ['AI'],
  description:
    'Emits session, status, then final or error. Heartbeats are SSE comments. Validation and capacity errors before the stream are JSON.',
  request: { body },
  responses: {
    200: {
      description: 'Server-Sent Events',
      content: { 'text/event-stream': { schema: { type: 'string' } } },
    },
    ...errorResponses,
  },
});
openApiRegistry.registerPath({
  method: 'delete',
  path: '/api/ai/sessions/{id}',
  summary: 'Clear an in-memory conversation',
  tags: ['AI'],
  request: deleteRequest,
  responses: {
    200: jsonResponse(
      'Session deletion outcome',
      successEnvelope(z.object({ id: z.uuid(), deleted: z.boolean() })),
    ),
    400: commonErrors[400],
    429: commonErrors[429],
  },
});
