import type { ErrorRequestHandler } from 'express';

import { AppError } from '../utils/AppError';
import { sendError } from '../utils/response';

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    sendError(res, error);
    return;
  }

  if (error instanceof Error && 'type' in error) {
    switch (error.type) {
      case 'entity.parse.failed':
        sendError(res, new AppError(400, 'INVALID_JSON', 'The request body must be valid JSON.'));
        return;
      case 'entity.too.large':
        sendError(res, new AppError(413, 'PAYLOAD_TOO_LARGE', 'The request body exceeds 1 MB.'));
        return;
    }
  }

  req.log?.error({ err: error }, 'Unexpected request error');
  sendError(res, new AppError(500, 'INTERNAL_ERROR', 'An unexpected server error occurred.'));
};
