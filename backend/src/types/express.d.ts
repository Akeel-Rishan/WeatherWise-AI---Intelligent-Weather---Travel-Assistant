import type { RequestSource } from '../middleware/validate.js';

declare global {
  namespace Express {
    interface Locals {
      requestId: string;
      validated?: Partial<Record<RequestSource, unknown>>;
    }
  }
}
