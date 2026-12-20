import { z } from 'zod';
import type { ValidatedHandler } from '../../../middleware/validate.js';
import { AppError } from '../../../utils/AppError.js';
import { sendSuccess } from '../../../utils/response.js';
import { chatBody } from './chat.schemas.js';
import { getChatService } from './chat.service.js';
import { openEventStream, trackDisconnect } from './sse.js';

export const chatRequest = { body: chatBody };
export const deleteRequest = { params: z.object({ id: z.uuid() }) };

export const postChat: ValidatedHandler<typeof chatRequest> = async (req, res) => {
  const client = trackDisconnect(res);
  try {
    const job = getChatService().begin(res.locals.validated.body, {
      ip: req.ip ?? 'unknown',
      signal: client.signal,
    });
    const result = await job.run();
    if (!client.signal.aborted) sendSuccess(res, result);
  } catch (error) {
    if (!client.signal.aborted) throw error;
  } finally {
    client.dispose();
  }
};

export const streamChat: ValidatedHandler<typeof chatRequest> = async (req, res) => {
  const client = trackDisconnect(res);
  let stream: ReturnType<typeof openEventStream> | undefined;
  let job: ReturnType<ReturnType<typeof getChatService>['begin']> | undefined;
  try {
    job = getChatService().begin(res.locals.validated.body, {
      ip: req.ip ?? 'unknown',
      signal: client.signal,
      onEvent: (event) => stream?.send(event.type, event.data),
    });
    stream = openEventStream(res);
    const result = await job.run();
    if (!client.signal.aborted) stream.send('final', result);
  } catch (error) {
    if (client.signal.aborted) return;
    if (!stream) throw error;
    const normalized =
      error instanceof AppError
        ? error
        : new AppError('INTERNAL_ERROR', 'An unexpected server error occurred.');
    stream.send('error', {
      success: false,
      error: { code: normalized.code, message: normalized.message, details: normalized.details },
      requestId: res.locals.requestId,
    });
  } finally {
    job?.cancelBeforeStart();
    stream?.close();
    client.dispose();
  }
};

export const deleteChat: ValidatedHandler<typeof deleteRequest> = (_req, res) => {
  sendSuccess(res, getChatService().delete(res.locals.validated.params.id));
};
