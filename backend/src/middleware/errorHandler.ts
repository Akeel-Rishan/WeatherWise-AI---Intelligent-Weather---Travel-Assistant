import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

import { env } from '../config/env.js';
import { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { sendError } from '../utils/response.js';
import { formatValidationIssues } from './validate.js';

function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) return AppError.validation(formatValidationIssues(error.issues));

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return AppError.conflict();
    if (error.code === 'P2025') return AppError.notFound('The requested record was not found.');
    return new AppError('DATABASE_ERROR', 'A database operation failed.');
  }

  if (error instanceof Error && 'type' in error) {
    if (error instanceof SyntaxError && error.type === 'entity.parse.failed') {
      return AppError.badRequest('Malformed JSON');
    }
    if (error.type === 'entity.too.large') {
      return new AppError('PAYLOAD_TOO_LARGE', 'The request body exceeds 1 MB.');
    }
  }

  const stack =
    env.NODE_ENV === 'development' && error instanceof Error
      ? error.stack
          ?.split('\n')
          .filter((line) => /^\s+at /.test(line))
          .join('\n')
      : undefined;
  return new AppError(
    'INTERNAL_ERROR',
    'An unexpected server error occurred.',
    stack ? { stack } : undefined,
  );
}

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  const normalized = normalizeError(error);
  const log = req.log ?? logger;
  const context = {
    requestId: res.locals.requestId,
    code: normalized.code,
    statusCode: normalized.statusCode,
  };

  if (normalized.statusCode >= 500) {
    log.error(context, 'Request failed');
  } else {
    log.warn(context, 'Request rejected');
  }

  if (res.headersSent) {
    next(normalized);
    return;
  }

  sendError(res, normalized);
};
