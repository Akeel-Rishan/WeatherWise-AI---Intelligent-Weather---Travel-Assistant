import { ERROR_STATUS, type ErrorCode } from '../config/constants.js';

export class AppError extends Error {
  readonly statusCode: (typeof ERROR_STATUS)[ErrorCode];

  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = ERROR_STATUS[code];
  }

  static validation(details: unknown) {
    return new AppError('VALIDATION_ERROR', 'Invalid request', details);
  }

  static badRequest(message: string) {
    return new AppError('BAD_REQUEST', message);
  }

  static notFound(message = 'The requested route was not found.') {
    return new AppError('NOT_FOUND', message);
  }

  static conflict(message = 'The request conflicts with an existing record.') {
    return new AppError('CONFLICT', message);
  }

  static upstream(message = 'An upstream service failed to respond successfully.') {
    return new AppError('UPSTREAM_ERROR', message);
  }

  static unavailable(message: string, details?: unknown) {
    return new AppError('SERVICE_UNAVAILABLE', message, details);
  }
}
