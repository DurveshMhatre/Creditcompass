import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import { BadRequestException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { AccountDeletionResponseDtoSchema, ApiErrorSchema } from '@creditcompass/contracts';
import { createApiClient } from '../../../packages/api-client/dist/index.js';
import { AppModule } from '../dist/app.module.js';
import { loadAndValidateEnv } from '../dist/config/env.js';
import { ApiExceptionFilter } from '../dist/common/api-exception.filter.js';
import { RedactedLogger } from '../dist/common/logger.service.js';
import { RateLimitGuard } from '../dist/common/rate-limit.guard.js';
import { RequestIdMiddleware } from '../dist/common/request-id.middleware.js';
import { SecurityHeadersMiddleware } from '../dist/common/security-headers.middleware.js';

function executionContext(request) {
  return { switchToHttp: () => ({ getRequest: () => request }) };
}

describe('Phase 5.3 API security hardening', () => {
  it('creates a UUID request id when the supplied id is only control characters', () => {
    const request = { headers: { 'x-request-id': '\r\n\u0000' } };
    const responseHeaders = {};
    const reply = { setHeader: (name, value) => (responseHeaders[name] = value) };
    let nextCalled = false;

    new RequestIdMiddleware().use(request, reply, () => { nextCalled = true; });

    assert.match(request.requestId, /^[0-9a-f-]{36}$/i);
    assert.equal(responseHeaders['X-Request-ID'], request.requestId);
    assert.equal(nextCalled, true);
  });

  it('returns a single safe error envelope with a real request id and no PII', () => {
    let status;
    let body;
    const headers = {};
    const request = { requestId: 'req-123', headers: {} };
    const reply = {
      status(value) { status = value; return this; },
      header(name, value) { headers[name] = value; return this; },
      send(value) { body = value; },
    };
    const host = { switchToHttp: () => ({ getRequest: () => request, getResponse: () => reply }) };

    new ApiExceptionFilter().catch(
      new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Bad input for test@example.com' } }),
      host,
    );

    assert.equal(status, 400);
    assert.equal(headers['X-Request-ID'], 'req-123');
    assert.deepEqual(Object.keys(body), ['error']);
    assert.deepEqual(body.error, {
      code: 'INVALID_INPUT',
      message: 'Bad input for [redacted]',
      requestId: 'req-123',
    });
  });

  it('hides internal exception text, SQL, and stack data', () => {
    let body;
    const reply = {
      status() { return this; },
      header() { return this; },
      send(value) { body = value; },
    };
    const host = {
      switchToHttp: () => ({ getRequest: () => ({ requestId: 'rid', headers: {} }), getResponse: () => reply }),
    };

    new ApiExceptionFilter().catch(new Error('SELECT * FROM user_profiles secret@example.com'), host);
    assert.equal(body.error.message, 'Unexpected server error');
    assert.equal(JSON.stringify(body).includes('SELECT'), false);
    assert.equal(JSON.stringify(body).includes('secret@example.com'), false);
  });

  it('redacts sensitive object keys and credential/financial content in strings', () => {
    const logger = new RedactedLogger();
    const safe = logger.redact({
      authorization: 'Bearer access-secret',
      prompt: 'private prompt text',
      amountPaise: '998877',
      note: 'Bearer another-secret',
    });
    const serialized = JSON.stringify(safe);
    assert.equal(serialized.includes('access-secret'), false);
    assert.equal(serialized.includes('private prompt text'), false);
    assert.equal(serialized.includes('998877'), false);
    assert.equal(serialized.includes('another-secret'), false);
  });

  it('does not rate-limit ordinary reads but limits feedback requests by IP and verified user', async () => {
    const previous = process.env.API_RATE_LIMIT_PER_MINUTE;
    process.env.API_RATE_LIMIT_PER_MINUTE = '1';
    try {
      const guard = new RateLimitGuard({ verifyAccessToken: async () => ({ userId: 'user-a' }) });
      const readContext = executionContext({ url: '/api/v1/credit-scores', method: 'GET', ip: '127.0.0.1' });
      for (let index = 0; index < 5; index += 1) assert.equal(await guard.canActivate(readContext), true);

      const feedbackRequest = {
        url: '/api/v1/ai/messages/123/feedback',
        method: 'POST',
        ip: '127.0.0.1',
        authUser: { userId: 'user-a' },
        headers: {},
      };
      const feedbackContext = executionContext(feedbackRequest);
      assert.equal(await guard.canActivate(feedbackContext), true);
      await assert.rejects(() => guard.canActivate(feedbackContext), (error) => error.getStatus() === 429);
    } finally {
      if (previous === undefined) delete process.env.API_RATE_LIMIT_PER_MINUTE;
      else process.env.API_RATE_LIMIT_PER_MINUTE = previous;
    }
  });

  it('applies API security headers', () => {
    const headers = {};
    let nextCalled = false;
    new SecurityHeadersMiddleware().use({}, { setHeader: (key, value) => (headers[key] = value) }, () => { nextCalled = true; });
    assert.equal(headers['X-Content-Type-Options'], 'nosniff');
    assert.equal(headers['X-Frame-Options'], 'DENY');
    assert.equal(headers['Content-Security-Policy'], "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
    assert.equal(nextCalled, true);
  });

  it('requires production CORS origins and rejects non-local HTTP origins', () => {
    const base = { DATABASE_URL: 'postgresql://app:local@127.0.0.1:5432/testdb', NODE_ENV: 'production' };
    assert.throws(() => loadAndValidateEnv(base), /CORS_ALLOWED_ORIGINS/);
    assert.throws(
      () => loadAndValidateEnv({ ...base, CORS_ALLOWED_ORIGINS: 'http://example.com' }),
      /CORS_ALLOWED_ORIGINS/,
    );
    assert.equal(
      loadAndValidateEnv({ ...base, CORS_ALLOWED_ORIGINS: 'https://app.example.test' }).CORS_ALLOWED_ORIGINS,
      'https://app.example.test',
    );
  });

  it('validates account-deletion and canonical API error contracts', () => {
    assert.equal(ApiErrorSchema.safeParse({
      error: { code: 'AUTH_REQUIRED', message: 'Sign in required.', requestId: 'rid-1' },
    }).success, true);
    assert.equal(AccountDeletionResponseDtoSchema.safeParse({
      deleted: true,
      deletedTables: ['user_profiles'],
      authIdentityRemoval: 'founder_run_required',
    }).success, true);
    assert.equal(AccountDeletionResponseDtoSchema.safeParse({
      deleted: true,
      deletedTables: [],
      authIdentityRemoval: 'already_deleted',
    }).success, false);
  });

  it('exposes self-deletion through the shared client and validates its response', async () => {
    const previousFetch = globalThis.fetch;
    let capturedUrl;
    let capturedMethod;
    globalThis.fetch = async (input, init) => {
      capturedUrl = String(input);
      capturedMethod = init.method;
      return new Response(JSON.stringify({
        deleted: true,
        deletedTables: ['credit_scores'],
        authIdentityRemoval: 'founder_run_required',
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };
    try {
      const client = createApiClient({ baseUrl: 'https://api.example.test' });
      const result = await client.deleteMyAccount();
      assert.equal(capturedUrl, 'https://api.example.test/api/v1/account/me');
      assert.equal(capturedMethod, 'DELETE');
      assert.deepEqual(result.deletedTables, ['credit_scores']);
    } finally {
      globalThis.fetch = previousFetch;
    }
  });

  it('keeps the audit log forced-RLS and append-only', async () => {
    const policy = await readFile(new URL('../../../db/policies/012_admin_audit_rls.sql', import.meta.url), 'utf8');
    assert.match(policy, /FORCE ROW LEVEL SECURITY/);
    assert.match(policy, /GRANT SELECT, INSERT/);
    assert.doesNotMatch(policy, /GRANT[^;]*(UPDATE|DELETE)/i);
    assert.doesNotMatch(policy, /FOR\\s+(UPDATE|DELETE)/i);
    assert.match(policy, /profile\.app_role = 'admin'/);
  });

  it('boots the API composition root with request/security middleware and error envelope', async () => {
    const env = loadAndValidateEnv({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://creditcompass_app:localonly@127.0.0.1:55433/cc53test',
    });
    const app = await NestFactory.create(AppModule.register(env), new FastifyAdapter(), { logger: false });
    try {
      app.enableCors({ origin: ['http://localhost:3000'] });
      app.useGlobalFilters(app.get(ApiExceptionFilter));
      await app.listen(0, '127.0.0.1');
      const address = app.getHttpServer().address();
      const response = await fetch(`http://127.0.0.1:${address.port}/api/v1/account/me`, { method: 'DELETE' });
      const payload = await response.json();
      assert.equal(response.status, 401, JSON.stringify(payload));
      assert.match(response.headers.get('x-request-id'), /^[0-9a-f-]{36}$/i);
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(payload.error.code, 'AUTH_MISSING_TOKEN');
      assert.equal(payload.error.requestId, response.headers.get('x-request-id'));
      assert.equal(Object.keys(payload).length, 1);
    } finally {
      await app.close();
    }
  });
});
