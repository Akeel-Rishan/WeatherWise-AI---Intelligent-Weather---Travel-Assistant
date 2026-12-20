import { pino } from 'pino';

import { env } from '../config/env.js';

const logLevel = { development: 'debug', test: 'silent', production: 'info' } as const;

export const logger = pino({
  level: logLevel[env.NODE_ENV],
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-api-key"]',
      'res.headers["set-cookie"]',
      'DATABASE_URL',
      'DIRECT_URL',
      'GEMINI_API_KEY',
      'req.headers["x-goog-api-key"]',
    ],
    remove: true,
  },
});
