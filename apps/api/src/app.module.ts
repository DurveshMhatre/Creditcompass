import {
  CallHandler,
  DynamicModule,
  ExecutionContext,
  Inject,
  Injectable,
  MiddlewareConsumer,
  Module,
  NestInterceptor,
  type Provider,
  NestModule,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { SentryModule } from '@sentry/nestjs/setup';
import { sql } from 'drizzle-orm';
import { mergeMap } from 'rxjs';
import type { FastifyReply } from 'fastify';
import { AcademyController, AdminAcademyController } from './academy/academy.controller.js';
import { AppController } from './app.controller.js';
import { AdminGuard } from './auth/admin.guard.js';
import { JwtAuthGuard, type AuthenticatedFastifyRequest } from './auth/jwt-auth.guard.js';
import {
  createSupabaseMfaStatusResolver,
  JwtService,
  type MfaStatusResolver,
} from './auth/jwt.service.js';
import { MeController } from './auth/me.controller.js';
import { AccountController } from './account/account.controller.js';
import { AccountService } from './account/account.service.js';
import { SessionsController } from './sessions/sessions.controller.js';
import type { AppEnv } from './config/env.js';
import { ActionsController } from './credit/actions.controller.js';
import { CreditAccountsController } from './credit/credit-accounts.controller.js';
import { CreditHealthController, RecommendationsController } from './credit/credit-health.controller.js';
import { CreditScoresController } from './credit/credit-scores.controller.js';
import { NotificationsController, RemindersController } from './credit/reminders.controller.js';
import { ReportIssuesController } from './credit/report-issues.controller.js';
import { DatabaseService } from './db/database.service.js';
import { OnboardingController } from './onboarding/onboarding.controller.js';
import { NOTIFICATION_CONTROLLERS, notificationProviders } from './notifications/notifications.module.js';
import { NotificationDeliveryService } from './notifications/delivery.service.js';
import { NotificationWorkerService } from './notifications/notification-worker.service.js';
import { NotificationsService } from './notifications/notifications.service.js';
import { AiController } from './modules/ai/ai.controller.js';
import { OpenAiCompatProviderAdapter } from './modules/ai/providers/openai-compat.provider.js';
import { ProviderRouterService } from './modules/ai/routing/provider-router.service.js';
import { RlsProbeController } from './probe/rls-probe.controller.js';
import { ProfileController } from './profile/profile.controller.js';
import { RateLimitGuard } from './common/rate-limit.guard.js';
import { ApiExceptionFilter } from './common/api-exception.filter.js';
import { RequestIdMiddleware } from './common/request-id.middleware.js';
import { SecurityHeadersMiddleware } from './common/security-headers.middleware.js';
import { RedactedLogger } from './common/logger.service.js';
import { MetricsService } from './common/metrics.service.js';
import { RequestLogInterceptor } from './common/request-log.middleware.js';

@Injectable()
class AdminCmsAuditInterceptor implements NestInterceptor {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(RedactedLogger) private readonly logger: RedactedLogger,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<AuthenticatedFastifyRequest>();
    const reply = context.switchToHttp().getResponse<FastifyReply>();
    const path = request.url.split('?', 1)[0] ?? request.url;
    const method = request.method.toUpperCase();
    if (!path.startsWith('/api/v1/admin/academy/articles') || !['POST', 'PATCH', 'DELETE'].includes(method)) {
      return next.handle();
    }

    return next.handle().pipe(mergeMap(async (result: unknown) => {
      const adminUserId = request.authUser?.userId;
      if (!adminUserId) return result;

      const action = method === 'POST' ? 'create' : method === 'DELETE' ? 'delete' : 'update';
      const pathId = path.match(/\/articles\/([0-9a-f-]{36})$/i)?.[1];
      const resultId = result && typeof result === 'object' && 'id' in result
        ? (result as { id?: unknown }).id
        : undefined;
      const targetId = pathId ?? (typeof resultId === 'string' && /^[0-9a-f-]{36}$/i.test(resultId) ? resultId : null);
      const headerRequestId = request.headers['x-request-id'];
      const requestId = request.requestId ?? (typeof headerRequestId === 'string' ? headerRequestId : null);

      try {
        await this.database.withUserContext(adminUserId, (tx) => tx.execute(sql`
          INSERT INTO public.admin_audit_log
            (admin_user_id, action, target_table, target_id, metadata, request_id)
          VALUES (
            ${adminUserId}::uuid,
            ${action},
            'academy_articles',
            ${targetId}::uuid,
            ${JSON.stringify({ method, statusCode: reply.statusCode })}::jsonb,
            ${requestId}
          )
        `));
      } catch {
        // Do not turn a successfully committed CMS mutation into a retryable 5xx.
        // Emit a redacted operational signal; never log article content or credentials.
        this.logger.error('Admin CMS audit insert failed', { requestId, action });
      }
      return result;
    }));
  }
}

@Module({})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(RequestIdMiddleware, SecurityHeadersMiddleware)
      .forRoutes('*');
  }

  static register(env: AppEnv): DynamicModule {
    const issuer =
      env.SUPABASE_JWT_ISSUER ??
      (env.SUPABASE_URL ? `${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1` : undefined);
    const jwksUrl =
      env.SUPABASE_JWKS_URL ??
      (env.SUPABASE_URL
        ? `${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1/.well-known/jwks.json`
        : undefined);
    const mfaStatusResolver: MfaStatusResolver | undefined =
      env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY
        ? createSupabaseMfaStatusResolver({
            supabaseUrl: env.SUPABASE_URL,
            serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
          })
        : undefined;
    const notificationWiring: Provider[] = notificationProviders(env).filter((provider) => {
      if (typeof provider !== 'object' || provider === null || !('provide' in provider)) return true;
      return provider.provide !== NotificationWorkerService;
    });

    return {
      module: AppModule,
      imports: [SentryModule.forRoot()],
      controllers: [
        AppController,
        MeController,
        ProfileController,
        OnboardingController,
        ActionsController,
        RemindersController,
        NotificationsController,
        AcademyController,
        AdminAcademyController,
        CreditAccountsController,
        CreditHealthController,
        RecommendationsController,
        CreditScoresController,
        ReportIssuesController,
        AiController,
        ...NOTIFICATION_CONTROLLERS,
        RlsProbeController,
        AccountController,
        SessionsController,
      ],
      providers: [
        {
          provide: DatabaseService,
          useFactory: () => new DatabaseService(env.DATABASE_URL, env.DB_HEALTH_TIMEOUT_MS),
        },
        {
          provide: JwtService,
          useFactory: () =>
            new JwtService({
              jwksUrl,
              issuer,
              audience: env.SUPABASE_JWT_AUDIENCE,
              mfaStatusResolver,
            }),
        },
        {
          provide: MetricsService,
          useFactory: () => new MetricsService(env.CLIENT_ERROR_REPORTING_ENABLED),
        },
        {
          provide: ProviderRouterService,
          inject: [MetricsService],
          useFactory: (metrics: MetricsService) =>
            new ProviderRouterService(
              [
                new OpenAiCompatProviderAdapter({
                  name: 'groq',
                  apiKey: env.GROQ_API_KEY,
                  model: env.GROQ_MODEL,
                  baseUrl: env.GROQ_BASE_URL,
                  allowPersonalizedData: env.GROQ_ALLOW_PERSONALIZED,
                }),
                new OpenAiCompatProviderAdapter({
                  name: 'openrouter',
                  apiKey: env.OPENROUTER_API_KEY,
                  model: env.OPENROUTER_MODEL,
                  baseUrl: env.OPENROUTER_BASE_URL,
                  allowPersonalizedData: env.OPENROUTER_ALLOW_PERSONALIZED,
                }),
              ],
              {
                primaryProvider: env.AI_PRIMARY_PROVIDER,
                fallbackProvider: env.AI_FALLBACK_PROVIDER,
                fallbackEnabled: env.AI_PROVIDER_FALLBACK_ENABLED,
                maxRetries: env.AI_MAX_RETRIES,
              },
              metrics,
            ),
        },
        {
          provide: 'AI_RUNTIME_LIMITS',
          useValue: {
            timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
            maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS,
            maxContextTokens: env.AI_MAX_CONTEXT_TOKENS,
            dailyUserLimit: env.AI_DAILY_USER_LIMIT,
          },
        },
        ...notificationWiring,
        {
          provide: NotificationWorkerService,
          inject: [NotificationsService, NotificationDeliveryService, MetricsService],
          useFactory: (
            notifications: NotificationsService,
            deliveries: NotificationDeliveryService,
            metrics: MetricsService,
          ) => new NotificationWorkerService(
            notifications,
            deliveries,
            {
              enabled: env.NOTIFICATION_WORKER_ENABLED,
              intervalMs: env.NOTIFICATION_WORKER_INTERVAL_MS,
              candidateLimit: env.NOTIFICATION_WORKER_BATCH_SIZE,
            },
            metrics,
          ),
        },
        JwtAuthGuard,
        AdminGuard,
        {
          provide: 'ACCOUNT_DELETE_AUTH_CONFIG',
          useValue: {
            supabaseUrl: env.SUPABASE_URL,
            serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
          },
        },
        AccountService,
        { provide: APP_GUARD, useClass: RateLimitGuard },
        { provide: APP_INTERCEPTOR, useClass: RequestLogInterceptor },
        { provide: APP_INTERCEPTOR, useClass: AdminCmsAuditInterceptor },
        ApiExceptionFilter,
        RequestIdMiddleware,
        SecurityHeadersMiddleware,
        RedactedLogger,
      ],
    };
  }
}