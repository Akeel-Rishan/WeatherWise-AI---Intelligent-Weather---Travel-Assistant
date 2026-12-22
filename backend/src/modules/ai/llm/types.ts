export type JsonSchema = Record<string, unknown>;
export type ToolDeclaration = { name: string; description: string; parameters: JsonSchema };
export type ToolCall = { id: string; name: string; args: unknown };
export type LlmMessage =
  | { role: 'user'; text: string }
  | { role: 'assistant'; text?: string; toolCalls?: ToolCall[]; providerData?: unknown }
  | { role: 'tool'; toolCallId: string; name: string; result: unknown };
export type LlmRequest = {
  systemInstruction?: string;
  messages: LlmMessage[];
  tools?: ToolDeclaration[];
  toolMode?: 'auto' | 'none' | 'any';
  temperature?: number;
  maxOutputTokens?: number;
  maxRetries?: number;
  signal?: AbortSignal;
};
export type LlmResponse = {
  text: string | null;
  toolCalls: ToolCall[];
  providerData?: unknown;
  finishReason: 'stop' | 'tool_calls' | 'length' | 'blocked' | 'error';
  usage?: { inputTokens: number; outputTokens: number };
};
export interface LlmProvider {
  name: 'gemini' | 'mock' | 'unconfigured' | 'disabled-by-config';
  model: string | null;
  isConfigured(): boolean;
  generate(request: LlmRequest): Promise<LlmResponse>;
}
