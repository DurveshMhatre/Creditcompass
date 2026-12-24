export type AiProviderName = 'groq' | 'openrouter';

export interface AiChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AiTokenUsage {
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
}

export interface AiCompletionRequest {
  messages: AiChatMessage[];
  maxOutputTokens: number;
  temperature?: number;
  responseFormat?: 'text' | 'json_object';
  timeoutMs: number;
  signal?: AbortSignal;
}

export interface AiCompletionResponse {
  provider: AiProviderName;
  model: string;
  content: string;
  usage: AiTokenUsage;
  latencyMs: number;
}

export type AiErrorCategory =
  | 'rate_limit'
  | 'timeout'
  | 'server_error'
  | 'network_error'
  | 'auth_error'
  | 'invalid_model'
  | 'bad_request'
  | 'malformed_response'
  | 'cancelled'
  | 'unconfigured';

export class AiProviderError extends Error {
  constructor(
    message: string,
    public readonly provider: AiProviderName | 'router',
    public readonly category: AiErrorCategory,
    public readonly recoverable: boolean,
    public readonly status?: number,
    public readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = 'AiProviderError';
  }
}

export interface AiProviderCapabilities {
  streaming: boolean;
  structuredJson: boolean;
  allowPersonalizedData: boolean;
  isConfigured: boolean;
}

export interface AiProviderAdapter {
  readonly name: AiProviderName;
  readonly model: string;
  readonly capabilities: AiProviderCapabilities;
  complete(request: AiCompletionRequest): Promise<AiCompletionResponse>;
}
