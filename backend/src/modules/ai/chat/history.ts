import type { LlmMessage } from '../llm/types.js';
import type { ChatTurn } from './session-store.js';

export function buildHistory(turns: ChatTurn[], maxTurns: number, maxChars = 6000): LlmMessage[] {
  const recent = maxTurns ? turns.slice(-maxTurns) : [];
  let size = recent.reduce((sum, t) => sum + t.userText.length + t.assistantText.length, 0);
  while (size > maxChars && recent.length) {
    const oldest = recent.shift();
    if (oldest) size -= oldest.userText.length + oldest.assistantText.length;
  }
  return recent.flatMap(({ userText, assistantText }): LlmMessage[] => [
    { role: 'user', text: userText },
    { role: 'assistant', text: assistantText },
  ]);
}
