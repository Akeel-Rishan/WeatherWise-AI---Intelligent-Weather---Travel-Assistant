import type { ChatProgress } from '@/types/chat';
const labels = {
  thinking: 'Thinking…',
  tool_start: 'Checking the data…',
  tool_end: 'Checking the data…',
  verifying: 'Double-checking the numbers…',
};
export const mapStatusEvent = (event: ChatProgress) =>
  event.label?.trim() ? event.label : labels[event.phase];
