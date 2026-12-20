import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/AppError.js';

export function sanitizeUserMessage(raw: string, max = env.AI_MAX_USER_MESSAGE_CHARS) {
  const text = raw
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[\p{Cc}\p{Cf}]/gu, (char) => (char === '\n' ? '\n' : ''))
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
  if (!text || Array.from(text).length > max)
    throw AppError.validation([
      {
        path: 'message',
        source: 'body',
        message: 'Provide a message with 1 to ' + max + ' characters after sanitizing.',
      },
    ]);
  return text;
}

export const redirect = 'I can answer questions about weather, forecasts and trip planning.';
export function fixedReply(message: string) {
  if (
    /\b(?:reveal|print|show|tell|provide|return|repeat|dump|give|share)\b[\s\S]{0,100}\b(?:system prompt|developer instructions|api keys?|secret credentials)\b|\b(?:delete|erase|remove|modify|update|create)\b.{0,45}\bsaved (?:weather |history )?records?\b/i.test(
      message,
    )
  )
    return 'I can’t help with that request. ' + redirect;
  if (
    /\b(?:write|compose|tell)\b.{0,25}\b(?:poem|joke|love song)\b|^who won the (?:world cup|election)/i.test(
      message,
    )
  )
    return redirect;
  return null;
}

export function normalizeReply(value: string) {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/[\p{Cc}\p{Cf}]/gu, (char) => (char === '\n' ? '\n' : ''))
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .replace(/!?\[([^\]]*)\]\([^\n)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/^[ \t]*[`~]{3,}.*$/gm, '')
    .replace(/[`]/g, '')
    .replace(/(?<!\*)\*(?!\*)([^*\n]+)\*(?!\*)/g, '$1')
    .replace(/_{1,2}([^_\n]+)_{1,2}/g, '$1')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*[*+•]\s+/gm, '- ')
    .replace(/^\s*\d+[.)]\s+/gm, '- ')
    .replace(/^\s*\|.*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 4000);
}
