import { z } from 'zod';
import { AppError } from '../../../utils/AppError.js';
import { logger } from '../../../utils/logger.js';
import type { ToolDeclaration } from '../llm/types.js';
import { fail, type ToolContext, type ToolResult, type ToolSuccess } from './types.js';

type ToolDefinition<S extends z.ZodObject, T> = {
  name: string;
  description: string;
  inputSchema: S;
  timeoutMs?: number;
  maxOutputBytes?: number;
  handler: (args: z.output<S>, ctx: ToolContext) => Promise<ToolResult<T>>;
  degrade?: (result: ToolSuccess<T>) => Iterable<ToolSuccess<unknown>>;
};
type RegisteredTool = {
  declaration: ToolDeclaration;
  timeoutMs?: number;
  maxOutputBytes?: number;
  run: (args: unknown, context: ToolContext, maxBytes: number) => Promise<ToolResult>;
};
export const resultBytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value));

function boundFailure(result: ToolResult, cap: number): ToolResult {
  if (!result.ok && result.error.candidates) {
    for (let count = result.error.candidates.length; count > 0; count--) {
      const next = {
        ...result,
        error: { ...result.error, candidates: result.error.candidates.slice(0, count) },
      };
      if (resultBytes(next) <= cap) return next;
    }
  }
  return fail('OUTPUT_TOO_LARGE', 'Tool output exceeds the size limit. Ask for a narrower result.');
}

export function defineTool<S extends z.ZodObject, T>(
  definition: ToolDefinition<S, T>,
): RegisteredTool {
  const { name, description, inputSchema, handler, degrade, timeoutMs, maxOutputBytes } =
    definition;
  const allowedKeys = new Set(Object.keys(inputSchema.shape));
  return {
    declaration: {
      name,
      description,
      parameters: z.toJSONSchema(inputSchema, { io: 'input', unrepresentable: 'any' }),
    },
    timeoutMs,
    maxOutputBytes,
    async run(raw, context, cap) {
      if (
        typeof raw === 'object' &&
        raw !== null &&
        !Array.isArray(raw) &&
        Object.keys(raw).some((key) => !allowedKeys.has(key))
      ) {
        return fail('INVALID_ARGUMENTS', 'Unexpected fields. Use only declared arguments.');
      }
      const result = await inputSchema.safeParseAsync(raw);
      context.signal?.throwIfAborted();
      if (!result.success) {
        const issues = result.error.issues.slice(0, 4).map((issue) => {
          if (issue.code === 'unrecognized_keys')
            return 'Unexpected fields. Use only declared arguments.';
          return (issue.path.length ? issue.path.join('.') + ': ' : '') + issue.message;
        });
        return fail('INVALID_ARGUMENTS', issues.join('. '));
      }
      const output = await handler(result.data, context);
      if (resultBytes(output) <= cap) return output;
      if (output.ok && degrade) {
        for (const smaller of degrade(output)) if (resultBytes(smaller) <= cap) return smaller;
      }
      return boundFailure(output, cap);
    },
  };
}

function normalizeError(error: unknown): ToolResult {
  if (error instanceof AppError) {
    if (error.statusCode === 502 || error.statusCode === 504 || error.statusCode === 429) {
      return fail(
        'UPSTREAM_UNAVAILABLE',
        'Weather data is temporarily unavailable. Try again later.',
        { retryable: true },
      );
    }
    if (error.code === 'NOT_FOUND')
      return fail('NOT_FOUND', 'The saved weather record was not found.');
    if (error.statusCode === 400) {
      const dates = error.message.match(/between (\d{4}-\d{2}-\d{2}) and (\d{4}-\d{2}-\d{2})/);
      if (dates)
        return fail(
          'DATE_OUT_OF_RANGE',
          'Available dates are ' + dates[1] + ' to ' + dates[2] + '.',
          { validRange: { from: dates[1], to: dates[2] } },
        );
      return fail(
        'INVALID_ARGUMENTS',
        'The service rejected the requested arguments. Check the place, coordinates and date.',
      );
    }
  }
  return fail('INTERNAL', 'The tool could not complete this lookup.');
}

export function createToolRegistry(
  tools: RegisteredTool[],
  config: { maxCalls: number; timeoutMs: number; maxBytes: number },
) {
  const entries = new Map(tools.map((tool) => [tool.declaration.name, tool]));
  async function call(tool: RegisteredTool, args: unknown, ctx: ToolContext) {
    const controller = new AbortController();
    const signal = ctx.signal
      ? AbortSignal.any([ctx.signal, controller.signal])
      : controller.signal;
    const timeout = setTimeout(
      () => controller.abort(),
      Math.min(tool.timeoutMs ?? config.timeoutMs, config.timeoutMs),
    );
    let cancel: () => void = () => undefined;
    try {
      if (signal.aborted)
        return fail('TOOL_TIMEOUT', 'The tool request was cancelled.', { retryable: true });
      const aborted = new Promise<ToolResult>((resolve) => {
        cancel = () =>
          resolve(
            fail('TOOL_TIMEOUT', 'The tool timed out or was cancelled.', { retryable: true }),
          );
        signal.addEventListener('abort', cancel, { once: true });
      });
      return await Promise.race([
        tool.run(
          args,
          { ...ctx, signal },
          Math.min(tool.maxOutputBytes ?? config.maxBytes, config.maxBytes),
        ),
        aborted,
      ]);
    } catch (error) {
      return signal.aborted
        ? fail('TOOL_TIMEOUT', 'The tool request was cancelled.', { retryable: true })
        : normalizeError(error);
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort', cancel);
    }
  }
  const used = new WeakMap<ToolContext['budget'], number>();
  return {
    list: () => tools.map(({ declaration }) => structuredClone(declaration)),
    async execute(name: string, args: unknown, ctx: ToolContext): Promise<ToolResult> {
      const started = performance.now();
      const tool = entries.get(name);
      const calls = used.get(ctx.budget) ?? 0;
      let result: ToolResult;
      if (
        !Number.isInteger(ctx.budget.remaining) ||
        ctx.budget.remaining <= 0 ||
        calls >= config.maxCalls
      ) {
        result = fail(
          'TOOL_BUDGET_EXCEEDED',
          'The tool budget is exhausted. Answer with the information you have.',
        );
      } else {
        used.set(ctx.budget, calls + 1);
        ctx.budget.remaining = Math.min(ctx.budget.remaining - 1, config.maxCalls - calls - 1);
        result = tool ? await call(tool, args, ctx) : fail('INVALID_ARGUMENTS', 'Unknown tool.');
      }
      logger.info(
        {
          tool: tool?.declaration.name ?? 'unknown',
          durationMs: Math.round(performance.now() - started),
          ok: result.ok,
          errorCode: result.ok ? undefined : result.error.code,
        },
        'AI tool completed',
      );
      return result;
    },
  };
}
