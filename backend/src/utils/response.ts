import type { Response } from 'express';

import type { AppError } from './AppError.js';

export function sendSuccess<T>(res: Response, data: T, statusCode = 200) {
  return res.status(statusCode).json({ success: true, data });
}

export function sendError(res: Response, error: AppError) {
  const { statusCode, code, message, details } = error;
  return res.status(statusCode).json({
    success: false,
    error: { code, message, details },
    requestId: res.locals.requestId,
  });
}
