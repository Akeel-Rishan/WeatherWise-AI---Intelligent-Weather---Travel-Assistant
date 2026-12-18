import type { RequestHandler } from 'express';
import type { ParamsDictionary, Query } from 'express-serve-static-core';
import type { z } from 'zod';

import { AppError } from '../utils/AppError.js';

const sources = ['body', 'query', 'params'] as const;
export type RequestSource = (typeof sources)[number];

type ValidationSchemas = Partial<Record<RequestSource, z.ZodType>>;

export type ValidatedLocals<S extends ValidationSchemas> = {
  validated: { [K in keyof S]: z.output<NonNullable<S[K]>> };
};

export type ValidatedHandler<S extends ValidationSchemas> = RequestHandler<
  ParamsDictionary,
  unknown,
  unknown,
  Query,
  ValidatedLocals<S>
>;

export function formatValidationIssues(issues: z.ZodError['issues'], source?: RequestSource) {
  return issues.map(({ path, message }) => ({
    path: path.map(String).join('.'),
    message,
    ...(source && { source }),
  }));
}

export function validate<S extends ValidationSchemas>(schemas: S): ValidatedHandler<S> {
  return async (req, res, next) => {
    const parsed: Partial<Record<RequestSource, unknown>> = {};
    const details: ReturnType<typeof formatValidationIssues> = [];

    for (const source of sources) {
      const schema = schemas[source];
      if (!schema) continue;

      const result = await schema.safeParseAsync(req[source]);
      if (result.success) {
        parsed[source] = result.data;
      } else {
        details.push(...formatValidationIssues(result.error.issues, source));
      }
    }

    if (details.length) {
      next(AppError.validation(details));
      return;
    }

    // Every supplied schema has now populated its corresponding output key.
    res.locals.validated = parsed as ValidatedLocals<S>['validated'];
    next();
  };
}
