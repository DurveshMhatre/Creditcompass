import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BadRequestException } from '@nestjs/common';
import { firstValueFrom, of, throwError } from 'rxjs';
import { AppController } from '../dist/app.controller.js';
import { MetricsService } from '../dist/common/metrics.service.js';
import { RequestLogInterceptor } from '../dist/common/request-log.middleware.js';
import { AiProviderError } from '../dist/modules/ai/ai-provider.interface.js';
import { ProviderRouterService } from '../dist/modules/ai/routing/provider-router.service.js';
import { NotificationWorkerService } from '../dist/notifications/notification-worker.service.js';

function httpContext(request, reply) {
  return {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => reply }),
  };
}

const AI_REQUEST = {
  messages: [{ role: 'user', content: 'must never be included in metrics or logs' }],
  maxOutputTokens: 32,
  timeoutMs: 200,
};

function adapter(name, complete) {
  return {
    name,
    model: 'test-model',
    capabilities: {
      streaming: false,
      structuredJson: false,
      allowPersonalizedData: false,
      isConfigured: true,
    },
    complete,
  };
}

describe('Phase 5.5 privacy-safe observability', () => {
  it('records bounded AI outcome and latency counters without request content', async () => {
    const metrics = new MetricsService();
    const router = new ProviderRouterService(
      [adapter('groq', async () => {
        throw new AiProviderError('temporary provider failure', 'groq', 'network_error', true);
      }), adapter('openrouter', async () => ({
        provider: 'openrouter',
        model: 'test-model',
        content: 'safe mocked response',
        usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
        latencyMs: 2,
      }))],
      { primaryProvider: 'groq', fallbackProvider: 'openrouter', fallbackEnabled: true, maxRetries: 0 },
      metrics,
    );

    const result = await router.complete(AI_REQUEST, { requiresPersonalizedData: false });
    assert.equal(result.fallbackUsed, true);
    const snapshot = metrics.snapshot();
    assert.deepEqual(snapshot.ai, {
      total: 1,
      success: 1,
      failure: 0,
      fallback: 1,
      averageLatencyMs: snapshot.ai.averageLatencyMs,
      maxLatencyMs: snapshot.ai.maxLatencyMs,
    });
    assert.equal(JSON.stringify(snapshot).includes('must never be included'), false);
    assert.equal(JSON.stringify(snapshot).includes('safe mocked response'), false);
  });

  it('records failed AI requests and does not make liveness depend on AI', async () => {
    const metrics = new MetricsService();
    const router = new ProviderRouterService(
      [adapter('groq', async () => {
        throw new AiProviderError('sensitive provider text', 'groq', 'auth_error', false);
      })],
      { primaryProvider: 'groq', fallbackProvider: 'none', fallbackEnabled: false, maxRetries: 0 },
      metrics,
    );
    await assert.rejects(() => router.complete(AI_REQUEST, { requiresPersonalizedData: false }));
    assert.equal(metrics.snapshot().ai.failure, 1);

    const controller = new AppController({ checkReadiness: async () => 'ready' }, metrics);
    assert.deepEqual(controller.health(), { status: 'ok', service: 'creditcompass-api' });
  });

  it('records aggregate notification heartbeat and backlog only', async () => {
    const metrics = new MetricsService();
    const worker = new NotificationWorkerService(
      { listDueCandidates: async () => [], generateAndEnqueueForCandidate: async () => ({ created: false, enqueued: 0 }) },
      {
        failExhausted: async () => 0,
        processBatch: async () => ({ claimed: 2, sent: 1, skipped: 0, failed: 1, retried: 0 }),
        backlog: async () => ({ pending: 7, claimed: 1, failed: 2, sent: 21 }),
      },
      { enabled: false, intervalMs: 30_000, candidateLimit: 10 },
      metrics,
    );
    worker.onModuleInit();
    const tick = await worker.tick();
    assert.equal(tick.sent, 1);
    const snapshot = metrics.snapshot();
    assert.equal(snapshot.notifications.worker.heartbeatStatus, 'ok');
    assert.deepEqual(snapshot.notifications.backlog, { pending: 7, claimed: 1, failed: 2, sent: 21 });
    assert.equal(JSON.stringify(snapshot).includes('user'), false);
  });

  it('logs route templates and bounded fields, never raw URL/body or query values', async () => {
    const events = [];
    const interceptor = new RequestLogInterceptor({ log: (message, fields) => events.push({ message, fields }) });
    const request = {
      method: 'GET',
      url: '/api/v1/accounts/private-account-id?amount=999999',
      routeOptions: { url: '/api/v1/accounts/:id' },
      requestId: '4aee5c9d-63ac-4a60-9755-2b58a26237f0',
      body: { prompt: 'private prompt' },
    };
    const reply = { statusCode: 200 };
    await firstValueFrom(interceptor.intercept(httpContext(request, reply), { handle: () => of({ ok: true }) }));

    assert.equal(events.length, 1);
    assert.deepEqual(Object.keys(events[0].fields).sort(), ['durationMs', 'method', 'requestId', 'route', 'status']);
    assert.equal(events[0].fields.route, '/api/v1/accounts/:id');
    assert.equal(events[0].fields.status, 200);
    assert.equal(JSON.stringify(events).includes('private-account-id'), false);
    assert.equal(JSON.stringify(events).includes('999999'), false);
    assert.equal(JSON.stringify(events).includes('private prompt'), false);
  });

  it('records error status without serializing exception text or stack', async () => {
    const events = [];
    const interceptor = new RequestLogInterceptor({ log: (message, fields) => events.push({ message, fields }) });
    const request = { method: 'POST', url: '/api/v1/client-errors', routeOptions: { url: '/api/v1/client-errors' } };
    await assert.rejects(() => firstValueFrom(interceptor.intercept(
      httpContext(request, { statusCode: 200 }),
      { handle: () => throwError(() => new BadRequestException('private@example.com')) },
    )));
    assert.equal(events[0].fields.status, 400);
    assert.equal(JSON.stringify(events).includes('private@example.com'), false);
  });

  it('accepts only fixed client event codes when opt-in reporting is enabled', () => {
    const metrics = new MetricsService(true);
    const controller = new AppController({ checkReadiness: async () => 'ready' }, metrics);
    assert.deepEqual(controller.reportClientError({ source: 'web', eventCode: 'global_boundary' }), { accepted: true });
    assert.deepEqual(metrics.snapshot().clientErrors.web, {
      route_boundary: 0,
      global_boundary: 1,
      runtime: 0,
      unhandled_rejection: 0,
    });
    assert.throws(
      () => controller.reportClientError({ source: 'web', eventCode: 'runtime', stack: 'private stack' }),
      BadRequestException,
    );
    assert.equal(JSON.stringify(metrics.snapshot()).includes('private stack'), false);
  });

  it('does not count client reports while reporting is disabled', () => {
    const metrics = new MetricsService(false);
    const controller = new AppController({ checkReadiness: async () => 'ready' }, metrics);
    assert.deepEqual(controller.reportClientError({ source: 'mobile', eventCode: 'runtime' }), { accepted: false });
    assert.equal(metrics.snapshot().clientErrors.mobile.runtime, 0);
  });
});
