import {
  AccountDeletionResponseDtoSchema,
  ActiveSessionDtoSchema,
  AcademyArticleDetailDtoSchema,
  AcademyArticleSummaryDtoSchema,
  AcademyCategoryDtoSchema,
  ActionCountsDtoSchema,
  ActionHistoryEntryDtoSchema,
  AggregateUtilisationDtoSchema,
  AiAvailabilityDtoSchema,
  AiConversationDtoSchema,
  AiMessageDtoSchema,
  AiPlanDtoSchema,
  BalanceSnapshotDtoSchema,
  CreditAccountDtoSchema,
  CreditActionDtoSchema,
  CreditHealthSummaryDtoSchema,
  CreditScoreEntryDtoSchema,
  DevicePushTokenDtoSchema,
  NotificationCategoryPreferencesDtoSchema,
  NotificationDeliveryDtoSchema,
  NotificationDtoSchema,
  NotificationPreferencesDtoSchema,
  OnboardingStateDtoSchema,
  PingResponseSchema,
  RecommendationDtoSchema,
  ReminderDtoSchema,
  ReportIssueDtoSchema,
  SelfAssessmentDtoSchema,
  UserProfileDtoSchema,
  type AccountDeletionResponseDto,
  type ActiveSessionDto,
  type AcademyArticleDetailDto,
  type AcademyArticleSummaryDto,
  type AcademyCategoryDto,
  type ActionCountsDto,
  type ActionHistoryEntryDto,
  type AggregateUtilisationDto,
  type AiAvailabilityDto,
  type AiConversationDto,
  type AiMessageDto,
  type AiMessageFeedbackInput,
  type AiPlanDto,
  type BalanceSnapshotDto,
  type AcceptAiPlanActionsInput,
  type CreateAcademyArticleInput,
  type CreateActionInput,
  type CreateAiConversationInput,
  type CreateBalanceSnapshotInput,
  type CreateCreditAccountInput,
  type CreateCreditScoreInput,
  type CreateReminderInput,
  type CreateReportIssueInput,
  type CreditAccountDto,
  type CreditActionDto,
  type CreditHealthSummaryDto,
  type CreditScoreEntryDto,
  type CreditSituation,
  type DevicePushTokenDto,
  type GenerateAiPlanInput,
  type NotificationCategoryPreferences,
  type NotificationDeliveryDto,
  type NotificationDto,
  type NotificationPreferencesDto,
  type OnboardingGoalCode,
  type OnboardingStateDto,
  type PingResponse,
  type RecommendationDto,
  type RegisterPushTokenInput,
  type ReminderDto,
  type RenameAiConversationInput,
  type ReportIssueDto,
  type SaveSelfAssessmentInput,
  type SelfAssessmentDto,
  type SendAiMessageInput,
  type SessionHeartbeatInput,
  type UnregisterPushTokenInput,
  type UpdateAcademyArticleInput,
  type UpdateActionInput,
  type UpdateAiConsentInput,
  type UpdateCreditAccountInput,
  type UpdateCreditScoreInput,
  type UpdateNotificationPreferencesInput,
  type UpdateProfileInput,
  type UpdateRecommendationStateInput,
  type UpdateReminderInput,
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
    public readonly serverCode?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export interface ParsedServerError {
  message?: string;
  code?: string;
  requestId?: string;
}

const MAX_SERVER_MESSAGE_LENGTH = 300;
const MAX_SERVER_ERROR_BODY_LENGTH = 64_000;

/**
 * Server error messages are displayed to users, so keep them single-line, bounded,
 * and free of control characters. Raw HTML/stack traces are never surfaced.
 */
export function sanitizeServerErrorText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return undefined;
  if (cleaned.length <= MAX_SERVER_MESSAGE_LENGTH) return cleaned;
  return `${cleaned.slice(0, MAX_SERVER_MESSAGE_LENGTH - 3)}...`;
}

/**
 * Extracts a safe error envelope from a failed response without throwing.
 * Supports both `{ error: { code, message, requestId } }` and flat `{ code, message }`
 * payloads; non-JSON bodies (HTML, proxies, empty) fall back to no message.
 */
export async function readServerError(response: Response): Promise<ParsedServerError> {
  try {
    const text = await response.text();
    if (!text || text.length > MAX_SERVER_ERROR_BODY_LENGTH) return {};
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return {};
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return {};
    const record = body as Record<string, unknown>;
    const nested =
      record.error && typeof record.error === 'object' && !Array.isArray(record.error)
        ? (record.error as Record<string, unknown>)
        : record;
    const code = typeof nested.code === 'string' ? sanitizeServerErrorText(nested.code)?.slice(0, 80) : undefined;
    const sanitizedRequestId =
      typeof nested.requestId === 'string' ? sanitizeServerErrorText(nested.requestId)?.slice(0, 128) : undefined;
    return {
      message: sanitizeServerErrorText(nested.message),
      code,
      requestId: sanitizedRequestId,
    };
  } catch {
    return {};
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

      const headerRequestId = response.headers.get('x-request-id');
      const requestId = headerRequestId
        ? sanitizeServerErrorText(headerRequestId)?.slice(0, 128)
        : undefined;
      if (!response.ok) {
        const serverError = await readServerError(response);
        throw new ApiClientError(
          serverError.message ?? `Request failed with status ${response.status}`,
          'HTTP_ERROR',
          response.status,
          requestId ?? serverError.requestId,
          serverError.code,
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

    async deleteMyAccount(): Promise<AccountDeletionResponseDto> {
      const data = await requestJson('/api/v1/account/me', { method: 'DELETE' });
      const parsed = AccountDeletionResponseDtoSchema.safeParse(data);
      if (!parsed.success) {
        throw new ApiClientError('API account-deletion response did not match contract schema', 'INVALID_RESPONSE');
      }
      return parsed.data;
    },

    async listActiveSessions(): Promise<ActiveSessionDto[]> {
      const data = (await requestJson('/api/v1/sessions')) as { items?: unknown[] };
      return (data.items ?? []).map((item) => ActiveSessionDtoSchema.parse(item));
    },

    async heartbeatSession(input: SessionHeartbeatInput): Promise<ActiveSessionDto[]> {
      const data = (await requestJson('/api/v1/sessions/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })) as { items?: unknown[] };
      return (data.items ?? []).map((item) => ActiveSessionDtoSchema.parse(item));
    },

    async removeActiveSession(id: string): Promise<{ deleted: true }> {
      return (await requestJson(`/api/v1/sessions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })) as { deleted: true };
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

    async listCreditAccounts(includeArchived = false): Promise<CreditAccountDto[]> {
      const qs = includeArchived ? '?includeArchived=true' : '';
      const data = (await requestJson(`/api/v1/credit-accounts${qs}`)) as { items?: unknown[] };
      return (data.items ?? []).map((item) => CreditAccountDtoSchema.parse(item));
    },

    async getAggregateUtilisation(): Promise<AggregateUtilisationDto> {
      const data = await requestJson('/api/v1/credit-accounts/utilisation');
      return AggregateUtilisationDtoSchema.parse(data);
    },

    async getCreditAccount(id: string): Promise<CreditAccountDto> {
      const data = await requestJson(`/api/v1/credit-accounts/${encodeURIComponent(id)}`);
      return CreditAccountDtoSchema.parse(data);
    },

    async createCreditAccount(input: CreateCreditAccountInput): Promise<CreditAccountDto> {
      const data = await requestJson('/api/v1/credit-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return CreditAccountDtoSchema.parse(data);
    },

    async updateCreditAccount(id: string, input: UpdateCreditAccountInput): Promise<CreditAccountDto> {
      const data = await requestJson(`/api/v1/credit-accounts/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return CreditAccountDtoSchema.parse(data);
    },

    async deleteCreditAccount(id: string): Promise<{ deleted: true }> {
      return (await requestJson(`/api/v1/credit-accounts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })) as { deleted: true };
    },

    async resetSampleAccounts(): Promise<{ deletedCount: number }> {
      return (await requestJson('/api/v1/credit-accounts/samples/reset', {
        method: 'DELETE',
      })) as { deletedCount: number };
    },

    async listAccountSnapshots(id: string): Promise<BalanceSnapshotDto[]> {
      const data = (await requestJson(`/api/v1/credit-accounts/${encodeURIComponent(id)}/snapshots`)) as {
        items?: unknown[];
      };
      return (data.items ?? []).map((item) => BalanceSnapshotDtoSchema.parse(item));
    },

    async upsertAccountSnapshot(id: string, input: CreateBalanceSnapshotInput): Promise<BalanceSnapshotDto> {
      const data = await requestJson(`/api/v1/credit-accounts/${encodeURIComponent(id)}/snapshots`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return BalanceSnapshotDtoSchema.parse(data);
    },

    async getCreditHealth(): Promise<CreditHealthSummaryDto> {
      const data = await requestJson('/api/v1/credit-health');
      return CreditHealthSummaryDtoSchema.parse(data);
    },

    async getSelfAssessment(): Promise<SelfAssessmentDto | null> {
      const data = (await requestJson('/api/v1/credit-health/assessment')) as { assessment: unknown | null };
      return data.assessment ? SelfAssessmentDtoSchema.parse(data.assessment) : null;
    },

    async saveSelfAssessment(input: SaveSelfAssessmentInput): Promise<CreditHealthSummaryDto> {
      const data = await requestJson('/api/v1/credit-health/assessment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return CreditHealthSummaryDtoSchema.parse(data);
    },

    async listRecommendations(): Promise<RecommendationDto[]> {
      const data = (await requestJson('/api/v1/recommendations')) as { items?: unknown[] };
      return (data.items ?? []).map((item) => RecommendationDtoSchema.parse(item));
    },

    async getRecommendation(key: string): Promise<RecommendationDto> {
      const data = await requestJson(`/api/v1/recommendations/${encodeURIComponent(key)}`);
      return RecommendationDtoSchema.parse(data);
    },

    async updateRecommendationState(
      key: string,
      input: UpdateRecommendationStateInput,
    ): Promise<RecommendationDto> {
      const data = await requestJson(`/api/v1/recommendations/${encodeURIComponent(key)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return RecommendationDtoSchema.parse(data);
    },

    async listActions(status?: string): Promise<{ items: CreditActionDto[]; counts: ActionCountsDto }> {
      const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
      const data = (await requestJson(`/api/v1/actions${qs}`)) as {
        items?: unknown[];
        counts?: unknown;
      };
      return {
        items: (data.items ?? []).map((item) => CreditActionDtoSchema.parse(item)),
        counts: ActionCountsDtoSchema.parse(data.counts),
      };
    },

    async createAction(input: CreateActionInput): Promise<CreditActionDto> {
      const data = await requestJson('/api/v1/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return CreditActionDtoSchema.parse(data);
    },

    async updateAction(id: string, input: UpdateActionInput): Promise<CreditActionDto> {
      const data = await requestJson(`/api/v1/actions/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return CreditActionDtoSchema.parse(data);
    },

    async deleteAction(id: string): Promise<{ deleted: true }> {
      return (await requestJson(`/api/v1/actions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })) as { deleted: true };
    },

    async listActionHistory(id: string): Promise<ActionHistoryEntryDto[]> {
      const data = (await requestJson(`/api/v1/actions/${encodeURIComponent(id)}/history`)) as {
        items?: unknown[];
      };
      return (data.items ?? []).map((item) => ActionHistoryEntryDtoSchema.parse(item));
    },

    async listReminders(): Promise<ReminderDto[]> {
      const data = (await requestJson('/api/v1/reminders')) as { items?: unknown[] };
      return (data.items ?? []).map((item) => ReminderDtoSchema.parse(item));
    },

    async createReminder(input: CreateReminderInput): Promise<ReminderDto> {
      const data = await requestJson('/api/v1/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return ReminderDtoSchema.parse(data);
    },

    async updateReminder(id: string, input: UpdateReminderInput): Promise<ReminderDto> {
      const data = await requestJson(`/api/v1/reminders/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return ReminderDtoSchema.parse(data);
    },

    async deleteReminder(id: string): Promise<{ deleted: true }> {
      return (await requestJson(`/api/v1/reminders/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })) as { deleted: true };
    },

    async listNotifications(): Promise<{ items: NotificationDto[]; unreadCount: number }> {
      const data = (await requestJson('/api/v1/notifications')) as {
        items?: unknown[];
        unreadCount?: number;
      };
      return {
        items: (data.items ?? []).map((item) => NotificationDtoSchema.parse(item)),
        unreadCount: typeof data.unreadCount === 'number' ? data.unreadCount : 0,
      };
    },

    async markNotificationRead(id: string): Promise<NotificationDto> {
      const data = await requestJson(`/api/v1/notifications/${encodeURIComponent(id)}/read`, {
        method: 'PATCH',
      });
      return NotificationDtoSchema.parse(data);
    },

    async markAllNotificationsRead(): Promise<{ updatedCount: number }> {
      return (await requestJson('/api/v1/notifications/read-all', {
        method: 'POST',
      })) as { updatedCount: number };
    },

    async getNotificationPreferences(): Promise<NotificationPreferencesDto> {
      const data = await requestJson('/api/v1/notifications/preferences');
      return NotificationPreferencesDtoSchema.parse(data);
    },

    async updateNotificationPreferences(
      input: UpdateNotificationPreferencesInput,
    ): Promise<NotificationPreferencesDto> {
      const data = await requestJson('/api/v1/notifications/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return NotificationPreferencesDtoSchema.parse(data);
    },

    async listNotificationDeliveries(): Promise<NotificationDeliveryDto[]> {
      const data = (await requestJson('/api/v1/notifications/deliveries')) as { items?: unknown[] };
      return (data.items ?? []).map((item) => NotificationDeliveryDtoSchema.parse(item));
    },

    async getNotificationCategoryPreferences(): Promise<NotificationCategoryPreferences> {
      const data = await requestJson('/api/v1/notifications/preferences/categories');
      return NotificationCategoryPreferencesDtoSchema.parse(data).categoryPreferences;
    },

    async updateNotificationCategoryPreferences(
      categoryPreferences: NotificationCategoryPreferences,
    ): Promise<NotificationCategoryPreferences> {
      const data = await requestJson('/api/v1/notifications/preferences/categories', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoryPreferences }),
      });
      return NotificationCategoryPreferencesDtoSchema.parse(data).categoryPreferences;
    },

    async registerPushToken(input: RegisterPushTokenInput): Promise<DevicePushTokenDto> {
      const data = await requestJson('/api/v1/notifications/push-tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return DevicePushTokenDtoSchema.parse(data);
    },

    async unregisterPushToken(input: UnregisterPushTokenInput): Promise<{ removed: boolean }> {
      return (await requestJson('/api/v1/notifications/push-tokens', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })) as { removed: boolean };
    },

    async listAcademyCategories(): Promise<AcademyCategoryDto[]> {
      const data = (await requestJson('/api/v1/academy/categories')) as { items?: unknown[] };
      return (data.items ?? []).map((item) => AcademyCategoryDtoSchema.parse(item));
    },

    async listAcademyArticles(params?: { category?: string; q?: string }): Promise<AcademyArticleSummaryDto[]> {
      const sp = new URLSearchParams();
      if (params?.category) sp.set('category', params.category);
      if (params?.q) sp.set('q', params.q);
      const qs = sp.toString() ? `?${sp.toString()}` : '';
      const data = (await requestJson(`/api/v1/academy/articles${qs}`)) as { items?: unknown[] };
      return (data.items ?? []).map((item) => AcademyArticleSummaryDtoSchema.parse(item));
    },

    async getAcademyArticle(slug: string): Promise<AcademyArticleDetailDto> {
      const data = await requestJson(`/api/v1/academy/articles/${encodeURIComponent(slug)}`);
      return AcademyArticleDetailDtoSchema.parse(data);
    },

    async toggleAcademyBookmark(articleId: string): Promise<{ bookmarked: boolean }> {
      return (await requestJson(`/api/v1/academy/articles/${encodeURIComponent(articleId)}/bookmark`, {
        method: 'POST',
      })) as { bookmarked: boolean };
    },

    async markAcademyCompleted(articleId: string): Promise<{ completed: boolean }> {
      return (await requestJson(`/api/v1/academy/articles/${encodeURIComponent(articleId)}/complete`, {
        method: 'POST',
      })) as { completed: boolean };
    },

    async adminListAcademyArticles(): Promise<AcademyArticleDetailDto[]> {
      const data = (await requestJson('/api/v1/admin/academy/articles')) as { items?: unknown[] };
      return (data.items ?? []).map((item) => AcademyArticleDetailDtoSchema.parse(item));
    },

    async adminCreateAcademyArticle(input: CreateAcademyArticleInput): Promise<AcademyArticleDetailDto> {
      const data = await requestJson('/api/v1/admin/academy/articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return AcademyArticleDetailDtoSchema.parse(data);
    },

    async adminUpdateAcademyArticle(
      id: string,
      input: UpdateAcademyArticleInput,
    ): Promise<AcademyArticleDetailDto> {
      const data = await requestJson(`/api/v1/admin/academy/articles/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return AcademyArticleDetailDtoSchema.parse(data);
    },

    async adminDeleteAcademyArticle(id: string): Promise<{ deleted: true }> {
      return (await requestJson(`/api/v1/admin/academy/articles/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })) as { deleted: true };
    },

    // Phase 4: AI Credit Coach, Consent & Plans
    async getAiAvailability(): Promise<AiAvailabilityDto> {
      const data = await requestJson('/api/v1/ai/status');
      return AiAvailabilityDtoSchema.parse(data);
    },

    async updateAiConsent(input: UpdateAiConsentInput): Promise<{ personalizedContextEnabled: boolean; updatedAt: string }> {
      return (await requestJson('/api/v1/ai/consent', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })) as { personalizedContextEnabled: boolean; updatedAt: string };
    },

    async listAiConversations(): Promise<AiConversationDto[]> {
      const data = (await requestJson('/api/v1/ai/conversations')) as { items?: unknown[] };
      return (data.items ?? []).map((item) => AiConversationDtoSchema.parse(item));
    },

    async createAiConversation(input?: CreateAiConversationInput): Promise<AiConversationDto> {
      const data = await requestJson('/api/v1/ai/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input ?? {}),
      });
      return AiConversationDtoSchema.parse(data);
    },

    async renameAiConversation(id: string, input: RenameAiConversationInput): Promise<AiConversationDto> {
      const data = await requestJson(`/api/v1/ai/conversations/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return AiConversationDtoSchema.parse(data);
    },

    async deleteAiConversation(id: string): Promise<{ deleted: true }> {
      return (await requestJson(`/api/v1/ai/conversations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })) as { deleted: true };
    },

    async getAiMessages(conversationId: string): Promise<AiMessageDto[]> {
      const data = (await requestJson(`/api/v1/ai/conversations/${encodeURIComponent(conversationId)}/messages`)) as {
        items?: unknown[];
      };
      return (data.items ?? []).map((item) => AiMessageDtoSchema.parse(item));
    },

    async sendAiMessage(
      conversationId: string,
      input: SendAiMessageInput,
    ): Promise<{ userMessage: AiMessageDto; assistantMessage: AiMessageDto }> {
      const data = (await requestJson(
        `/api/v1/ai/conversations/${encodeURIComponent(conversationId)}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        },
      )) as { userMessage: unknown; assistantMessage: unknown };
      return {
        userMessage: AiMessageDtoSchema.parse(data.userMessage),
        assistantMessage: AiMessageDtoSchema.parse(data.assistantMessage),
      };
    },

    async submitAiFeedback(messageId: string, input: AiMessageFeedbackInput): Promise<{ saved: true }> {
      return (await requestJson(`/api/v1/ai/messages/${encodeURIComponent(messageId)}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })) as { saved: true };
    },

    async listAiPlans(): Promise<AiPlanDto[]> {
      const data = (await requestJson('/api/v1/ai/plans')) as { items?: unknown[] };
      return (data.items ?? []).map((item) => AiPlanDtoSchema.parse(item));
    },

    async generateAiPlan(input: GenerateAiPlanInput): Promise<AiPlanDto> {
      const data = await requestJson('/api/v1/ai/plans/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return AiPlanDtoSchema.parse(data);
    },

    async acceptAiPlanActions(planId: string, input: AcceptAiPlanActionsInput): Promise<AiPlanDto> {
      const data = await requestJson(`/api/v1/ai/plans/${encodeURIComponent(planId)}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return AiPlanDtoSchema.parse(data);
    },
  };
}
