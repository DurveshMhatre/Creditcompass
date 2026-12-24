import {
  AiProviderError,
  type AiCompletionRequest,
  type AiCompletionResponse,
  type AiProviderAdapter,
  type AiProviderName,
} from '../ai-provider.interface.js';

export interface ProviderRouterConfig {
  primaryProvider: AiProviderName;
  fallbackProvider: AiProviderName | 'none';
  fallbackEnabled: boolean;
  maxRetries: number;
  baseBackoffMs?: number;
}

export interface AiMetricsSink {
  recordAiOutcome(input: { success: boolean; fallbackUsed: boolean; latencyMs: number }): void;
}

export interface RoutedCompletionResult extends AiCompletionResponse {
  fallbackUsed: boolean;
  attempts: number;
  errorCategories: string[];
}

export interface ProviderAvailabilitySummary {
  available: boolean;
  personalizedAvailable: boolean;
  primaryProvider: AiProviderName;
  fallbackProvider: AiProviderName | 'none';
  providers: Array<{
    name: AiProviderName;
    model: string;
    configured: boolean;
    allowPersonalizedData: boolean;
  }>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Provider-independent LLM router with bounded retries, exponential backoff,
 * Retry-After respect, and strict personalised-data privacy gating.
 */
export class ProviderRouterService {
  private readonly adapters = new Map<AiProviderName, AiProviderAdapter>();

  constructor(
    adapters: AiProviderAdapter[],
    private readonly config: ProviderRouterConfig,
    private readonly metrics?: AiMetricsSink,
  ) {
    for (const adapter of adapters) {
      this.adapters.set(adapter.name, adapter);
    }
  }

  getAvailability(): ProviderAvailabilitySummary {
    const list = Array.from(this.adapters.values()).map((a) => ({
      name: a.name,
      model: a.model,
      configured: a.capabilities.isConfigured,
      allowPersonalizedData: a.capabilities.allowPersonalizedData,
    }));
    const available = list.some((p) => p.configured);
    const personalizedAvailable = list.some((p) => p.configured && p.allowPersonalizedData);
    return {
      available,
      personalizedAvailable,
      primaryProvider: this.config.primaryProvider,
      fallbackProvider: this.config.fallbackEnabled ? this.config.fallbackProvider : 'none',
      providers: list,
    };
  }

  async complete(
    request: AiCompletionRequest,
    options: { requiresPersonalizedData: boolean },
  ): Promise<RoutedCompletionResult> {
    const startedAt = Date.now();
    try {
      const result = await this.completeInternal(request, options);
      this.metrics?.recordAiOutcome({
        success: true,
        fallbackUsed: result.fallbackUsed,
        latencyMs: Date.now() - startedAt,
      });
      return result;
    } catch (error) {
      this.metrics?.recordAiOutcome({
        success: false,
        fallbackUsed: false,
        latencyMs: Date.now() - startedAt,
      });
      throw error;
    }
  }

  private async completeInternal(
    request: AiCompletionRequest,
    options: { requiresPersonalizedData: boolean },
  ): Promise<RoutedCompletionResult> {
    const candidateNames: AiProviderName[] = [this.config.primaryProvider];
    if (
      this.config.fallbackEnabled &&
      this.config.fallbackProvider !== 'none' &&
      this.config.fallbackProvider !== this.config.primaryProvider
    ) {
      candidateNames.push(this.config.fallbackProvider);
    }

    const candidates: AiProviderAdapter[] = [];
    for (const name of candidateNames) {
      const adapter = this.adapters.get(name);
      if (!adapter || !adapter.capabilities.isConfigured) continue;
      // Never route personalised financial context to an unapproved provider
      if (options.requiresPersonalizedData && !adapter.capabilities.allowPersonalizedData) {
        continue;
      }
      candidates.push(adapter);
    }

    if (candidates.length === 0) {
      throw new AiProviderError(
        options.requiresPersonalizedData
          ? 'No AI provider is approved and configured for personalised financial context.'
          : 'No AI provider is currently configured.',
        'router',
        'unconfigured',
        false,
      );
    }

    let attempts = 0;
    const errorCategories: string[] = [];
    let lastError: AiProviderError | undefined;
    const baseBackoff = this.config.baseBackoffMs ?? 250;

    for (let idx = 0; idx < candidates.length; idx++) {
      const adapter = candidates[idx];
      const maxAttemptsForAdapter = 1 + Math.max(0, this.config.maxRetries);

      for (let retry = 0; retry < maxAttemptsForAdapter; retry++) {
        attempts++;
        try {
          const response = await adapter.complete(request);
          return {
            ...response,
            fallbackUsed: idx > 0,
            attempts,
            errorCategories,
          };
        } catch (err) {
          const normalized =
            err instanceof AiProviderError
              ? err
              : new AiProviderError('Unknown provider error', adapter.name, 'server_error', true);
          lastError = normalized;
          errorCategories.push(`${adapter.name}:${normalized.category}`);

          if (!normalized.recoverable || normalized.category === 'cancelled') {
            throw normalized;
          }

          if (retry < maxAttemptsForAdapter - 1) {
            const delay =
              normalized.retryAfterMs ?? Math.min(baseBackoff * 2 ** retry, 4000);
            await sleep(delay);
          }
        }
      }
    }

    throw (
      lastError ??
      new AiProviderError('All AI providers are temporarily unavailable.', 'router', 'server_error', true)
    );
  }
}
