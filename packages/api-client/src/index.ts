import {
  CreditScoreEntryDtoSchema,
  OnboardingStateDtoSchema,
  PingResponseSchema,
  ReportIssueDtoSchema,
  UserProfileDtoSchema,
  type CreateCreditScoreInput,
  type CreateReportIssueInput,
  type CreditScoreEntryDto,
  type CreditSituation,
  type OnboardingGoalCode,
  type OnboardingStateDto,
  type PingResponse,
  type ReportIssueDto,
  type UpdateCreditScoreInput,
  type UpdateProfileInput,
  type UpdateReportIssueInput,
  type UserProfileDto,
} from '@creditcompass/contracts';

export type ApiClientErrorCode =
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'HTTP_ERROR'
  | 'INVALID_RESPONSE';

export interface ApiClientOptions {
  baseUrl: string;
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
  getAccessToken?: () => Promise<string | null> | string | null;
}

export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly code: ApiClientErrorCode,
    public readonly status?: number,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createApiClient(options: ApiClientOptions) {
  const baseUrl = options.baseUrl.replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? 15_000;
  const maxRetries = Math.max(0, options.retries ?? 0);
  const retryDelayMs = Math.max(0, options.retryDelayMs ?? 300);

  async function requestOnce(path: string, init?: RequestInit): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers = new Headers(init?.headers);
      headers.set('Accept', 'application/json');

      const token = await options.getAccessToken?.();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }

      const response = await fetch(`${baseUrl}${path}`, {
        ...init,
        headers,
        signal: controller.signal,
      });

      const requestId = response.headers.get('x-request-id') ?? undefined;
      if (!response.ok) {
        throw new ApiClientError(
          `Request failed with status ${response.status}`,
          'HTTP_ERROR',
          response.status,
          requestId,
        );
      }

      try {
        return await response.json();
      } catch {
        throw new ApiClientError(
          'API returned invalid JSON response',
          'INVALID_RESPONSE',
          response.status,
          requestId,
        );
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        throw err;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new ApiClientError(
          `Request timed out after ${timeoutMs}ms`,
          'TIMEOUT',
        );
      }
      throw new ApiClientError(
        err instanceof Error ? err.message : 'Network request failed',
        'NETWORK_ERROR',
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async function requestJson(path: string, init?: RequestInit): Promise<unknown> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await requestOnce(path, init);
      } catch (err) {
        lastError = err;
        const retryable =
          err instanceof ApiClientError &&
          (err.code === 'NETWORK_ERROR' ||
            err.code === 'TIMEOUT' ||
            (err.code === 'HTTP_ERROR' && (err.status ?? 0) >= 500));
        if (!retryable || attempt === maxRetries) {
          throw err;
        }
        await sleep(retryDelayMs * (attempt + 1));
      }
    }
    throw lastError;
  }

  return {
    async ping(): Promise<PingResponse> {
      const data = await requestJson('/api/v1/ping');
      const parsed = PingResponseSchema.safeParse(data);
      if (!parsed.success) {
        throw new ApiClientError(
          'API ping response did not match contract schema',
          'INVALID_RESPONSE',
        );
      }
      return parsed.data;
    },

    async bootstrapProfile(input?: { displayName?: string }): Promise<UserProfileDto> {
      const data = await requestJson('/api/v1/profile/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input ?? {}),
      });
      const parsed = UserProfileDtoSchema.safeParse(data);
      if (!parsed.success) {
        throw new ApiClientError('API profile response did not match contract schema', 'INVALID_RESPONSE');
      }
      return parsed.data;
    },

    async getProfile(): Promise<UserProfileDto> {
      const data = await requestJson('/api/v1/profile');
      const parsed = UserProfileDtoSchema.safeParse(data);
      if (!parsed.success) {
        throw new ApiClientError('API profile response did not match contract schema', 'INVALID_RESPONSE');
      }
      return parsed.data;
    },

    async updateProfile(input: UpdateProfileInput): Promise<UserProfileDto> {
      const data = await requestJson('/api/v1/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const parsed = UserProfileDtoSchema.safeParse(data);
      if (!parsed.success) {
        throw new ApiClientError('API profile response did not match contract schema', 'INVALID_RESPONSE');
      }
      return parsed.data;
    },

    async getOnboarding(): Promise<OnboardingStateDto> {
      const data = await requestJson('/api/v1/onboarding');
      const parsed = OnboardingStateDtoSchema.safeParse(data);
      if (!parsed.success) {
        throw new ApiClientError('API onboarding response did not match contract schema', 'INVALID_RESPONSE');
      }
      return parsed.data;
    },

    async saveOnboardingGoals(goals: OnboardingGoalCode[]): Promise<{ goals: OnboardingGoalCode[] }> {
      const data = await requestJson('/api/v1/onboarding/goals', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goals }),
      });
      return data as { goals: OnboardingGoalCode[] };
    },

    async saveOnboardingSituation(creditSituation: CreditSituation): Promise<{ creditSituation: CreditSituation }> {
      const data = await requestJson('/api/v1/onboarding/situation', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creditSituation }),
      });
      return data as { creditSituation: CreditSituation };
    },

    async completeOnboarding(): Promise<{ completedAt: string }> {
      const data = await requestJson('/api/v1/onboarding/complete', {
        method: 'PATCH',
      });
      return data as { completedAt: string };
    },

    async listCreditScores(): Promise<CreditScoreEntryDto[]> {
      const data = (await requestJson('/api/v1/credit-scores')) as { items?: unknown[] };
      return (data.items ?? []).map((item) => CreditScoreEntryDtoSchema.parse(item));
    },

    async createCreditScore(input: CreateCreditScoreInput): Promise<CreditScoreEntryDto> {
      const data = await requestJson('/api/v1/credit-scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return CreditScoreEntryDtoSchema.parse(data);
    },

    async updateCreditScore(id: string, input: UpdateCreditScoreInput): Promise<CreditScoreEntryDto> {
      const data = await requestJson(`/api/v1/credit-scores/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return CreditScoreEntryDtoSchema.parse(data);
    },

    async deleteCreditScore(id: string): Promise<{ deleted: true }> {
      return (await requestJson(`/api/v1/credit-scores/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })) as { deleted: true };
    },

    async listReportIssues(): Promise<ReportIssueDto[]> {
      const data = (await requestJson('/api/v1/report-issues')) as { items?: unknown[] };
      return (data.items ?? []).map((item) => ReportIssueDtoSchema.parse(item));
    },

    async createReportIssue(input: CreateReportIssueInput): Promise<ReportIssueDto> {
      const data = await requestJson('/api/v1/report-issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return ReportIssueDtoSchema.parse(data);
    },

    async updateReportIssue(id: string, input: UpdateReportIssueInput): Promise<ReportIssueDto> {
      const data = await requestJson(`/api/v1/report-issues/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return ReportIssueDtoSchema.parse(data);
    },

    async deleteReportIssue(id: string): Promise<{ deleted: true }> {
      return (await requestJson(`/api/v1/report-issues/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })) as { deleted: true };
    },
  };
}
