import {
  AiProviderError,
  type AiCompletionRequest,
  type AiCompletionResponse,
  type AiProviderAdapter,
  type AiProviderCapabilities,
  type AiProviderName,
} from '../ai-provider.interface.js';

export interface OpenAiCompatProviderConfig {
  name: AiProviderName;
  apiKey?: string;
  model: string;
  baseUrl: string;
  allowPersonalizedData: boolean;
  extraHeaders?: Record<string, string>;
  fetchImpl?: typeof fetch;
}

function parseRetryAfterMs(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 10_000);
  }
  const dateMs = Date.parse(header);
  if (!Number.isNaN(dateMs)) {
    const delta = dateMs - Date.now();
    return delta > 0 ? Math.min(delta, 10_000) : undefined;
  }
  return undefined;
}

/**
 * Shared OpenAI-compatible HTTP adapter for Groq and OpenRouter.
 * Never logs API keys or full user prompts; normalises all errors safely.
 */
export class OpenAiCompatProviderAdapter implements AiProviderAdapter {
  readonly name: AiProviderName;
  readonly model: string;
  readonly capabilities: AiProviderCapabilities;
  private readonly apiKey?: string;
  private readonly baseUrl: string;
  private readonly extraHeaders?: Record<string, string>;
  private readonly fetchImpl: typeof fetch;

  constructor(config: OpenAiCompatProviderConfig) {
    this.name = config.name;
    this.model = config.model;
    this.apiKey = config.apiKey?.trim() || undefined;
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.extraHeaders = config.extraHeaders;
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.capabilities = {
      streaming: true,
      structuredJson: true,
      allowPersonalizedData: config.allowPersonalizedData,
      isConfigured: Boolean(this.apiKey),
    };
  }

  async complete(request: AiCompletionRequest): Promise<AiCompletionResponse> {
    if (!this.apiKey) {
      throw new AiProviderError(
        `${this.name} API key is not configured`,
        this.name,
        'unconfigured',
        true,
      );
    }

    const controller = new AbortController();
    const timeoutHandle = setTimeout(() => controller.abort(new Error('timeout')), request.timeoutMs);
    const onExternalAbort = () => controller.abort(request.signal?.reason ?? new Error('cancelled'));
    if (request.signal) {
      if (request.signal.aborted) {
        clearTimeout(timeoutHandle);
        throw new AiProviderError('Request cancelled', this.name, 'cancelled', false);
      }
      request.signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const startedAt = Date.now();
    try {
      const payload: Record<string, unknown> = {
        model: this.model,
        messages: request.messages,
        max_tokens: request.maxOutputTokens,
        temperature: request.temperature ?? 0.3,
      };
      if (request.responseFormat === 'json_object') {
        payload.response_format = { type: 'json_object' };
      }

      const res = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
          ...(this.extraHeaders ?? {}),
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const latencyMs = Date.now() - startedAt;

      if (!res.ok) {
        const retryAfterMs = parseRetryAfterMs(res.headers.get('retry-after'));
        if (res.status === 429) {
          throw new AiProviderError(
            `${this.name} rate limit exceeded`,
            this.name,
            'rate_limit',
            true,
            429,
            retryAfterMs,
          );
        }
        if (res.status === 401 || res.status === 403) {
          throw new AiProviderError(
            `${this.name} authentication failed`,
            this.name,
            'auth_error',
            false,
            res.status,
          );
        }
        if (res.status === 404) {
          throw new AiProviderError(
            `${this.name} model not found or unavailable`,
            this.name,
            'invalid_model',
            false,
            404,
          );
        }
        if (res.status >= 500) {
          throw new AiProviderError(
            `${this.name} temporary server error (${res.status})`,
            this.name,
            'server_error',
            true,
            res.status,
          );
        }
        throw new AiProviderError(
          `${this.name} rejected request (${res.status})`,
          this.name,
          'bad_request',
          false,
          res.status,
        );
      }

      const json = (await res.json()) as {
        model?: string;
        choices?: Array<{ message?: { content?: unknown } }>;
        usage?: { prompt_tokens?: unknown; completion_tokens?: unknown; total_tokens?: unknown };
      };

      const content = json.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || !content.trim()) {
        throw new AiProviderError(
          `${this.name} returned an empty or malformed response`,
          this.name,
          'malformed_response',
          true,
        );
      }

      return {
        provider: this.name,
        model: typeof json.model === 'string' && json.model.length > 0 ? json.model : this.model,
        content: content.trim(),
        usage: {
          promptTokens: typeof json.usage?.prompt_tokens === 'number' ? json.usage.prompt_tokens : null,
          completionTokens:
            typeof json.usage?.completion_tokens === 'number' ? json.usage.completion_tokens : null,
          totalTokens: typeof json.usage?.total_tokens === 'number' ? json.usage.total_tokens : null,
        },
        latencyMs,
      };
    } catch (err) {
      if (err instanceof AiProviderError) {
        throw err;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        const isExternal = Boolean(request.signal?.aborted);
        throw new AiProviderError(
          isExternal ? 'Request cancelled' : `${this.name} request timed out`,
          this.name,
          isExternal ? 'cancelled' : 'timeout',
          !isExternal,
        );
      }
      throw new AiProviderError(
        `${this.name} connection failed`,
        this.name,
        'network_error',
        true,
      );
    } finally {
      clearTimeout(timeoutHandle);
      if (request.signal) {
        request.signal.removeEventListener('abort', onExternalAbort);
      }
    }
  }
}
