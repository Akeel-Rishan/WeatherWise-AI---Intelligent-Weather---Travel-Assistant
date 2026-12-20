import { env } from '../../config/env.js';
import { getChatService } from './chat/chat.service.js';
import { getLlmProvider } from './llm/factory.js';
import { aiTools } from './tools/index.js';
import { summaryService } from './summary/summary.service.js';
import { tripOverviewService } from '../travel/overview/service.js';

export function getAiStatus() {
  const provider = getLlmProvider();
  return {
    available: provider.isConfigured(),
    provider: provider.name,
    model: provider.model,
    tools: aiTools.list().map((tool) => tool.name),
    limits: { maxToolCallsPerRequest: env.AI_MAX_TOOL_CALLS_PER_REQUEST },
    metrics: {
      ...getChatService().metrics(),
      ...summaryService.metrics(),
      ...tripOverviewService.metrics(),
    },
  };
}
