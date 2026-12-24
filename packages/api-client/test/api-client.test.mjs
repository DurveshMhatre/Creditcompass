import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { ApiClientError, createApiClient } from '../dist/index.js';

function startMockServer(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function validPayload(database = 'ready') {
  return {
    status: 'ok',
    service: 'creditcompass-api',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
    database,
    scoreRange: { min: 300, max: 900 },
    defaults: {
      country: 'IN',
      currency: 'INR',
      locale: 'en-IN',
      timezone: 'Asia/Kolkata',
    },
  };
}

describe('@creditcompass/api-client walking skeleton & 5 failure scenarios', () => {
  let mode = 'ready';
  let server;
  let baseUrl;

  before(async () => {
    const started = await startMockServer((req, res) => {
      if (mode === 'ready') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(validPayload('ready')));
        return;
      }
      if (mode === 'db-unavailable') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(validPayload('unavailable')));
        return;
      }
      if (mode === 'http-500') {
        res.writeHead(500, {
          'Content-Type': 'application/json',
          'x-request-id': 'req-test-500',
        });
        res.end(JSON.stringify({ error: { code: 'INTERNAL', message: 'Boom', requestId: 'req-test-500' } }));
        return;
      }
      if (mode === 'malformed-json') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{not-valid-json');
        return;
      }
      if (mode === 'http-429-envelope') {
        res.writeHead(429, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: {
              code: 'AI_QUOTA_EXCEEDED',
              message: 'Daily AI Coach message limit reached.\nPlease\u0000 try   again tomorrow.',
              requestId: 'req-body-429',
            },
          }),
        );
        return;
      }
      if (mode === 'http-400-flat-body') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            code: 'INVALID_MESSAGE',
            message: '  Message must be between 1 and 2000 characters  ',
            requestId: 'req-flat-400',
          }),
        );
        return;
      }
      if (mode === 'http-400-header-wins') {
        res.writeHead(400, {
          'Content-Type': 'application/json',
          'x-request-id': 'req-header-400',
        });
        res.end(
          JSON.stringify({
            error: { code: 'VALIDATION', message: 'Invalid request', requestId: 'req-body-400' },
          }),
        );
        return;
      }
      if (mode === 'http-502-html') {
        res.writeHead(502, { 'Content-Type': 'text/html' });
        res.end('<html><body><h1>502 Bad Gateway</h1><pre>upstream stack trace</pre></body></html>');
        return;
      }
      if (mode === 'http-400-long-message') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: {
              code: 'X'.repeat(120),
              message: `Bad ${String.fromCharCode(1)}request ${'a'.repeat(500)}`,
            },
          }),
        );
        return;
      }
      if (mode === 'timeout') {
        // Deliberately delay longer than client timeoutMs
        setTimeout(() => {
          if (!res.writableEnded) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(validPayload('ready')));
          }
        }, 400);
        return;
      }
      res.writeHead(404);
      res.end();
    });
    server = started.server;
    baseUrl = started.baseUrl;
  });

  after(() => {
    server.close();
  });

  it('happy path: parses valid PingResponse with database ready', async () => {
    mode = 'ready';
    const client = createApiClient({ baseUrl, timeoutMs: 2000 });
    const data = await client.ping();
    assert.equal(data.status, 'ok');
    assert.equal(data.database, 'ready');
    assert.equal(data.scoreRange.min, 300);
    assert.equal(data.scoreRange.max, 900);
  });

  it('failure 1: unreachable API throws NETWORK_ERROR', async () => {
    const client = createApiClient({ baseUrl: 'http://127.0.0.1:5998', timeoutMs: 1000 });
    await assert.rejects(() => client.ping(), (err) => {
      assert.ok(err instanceof ApiClientError);
      assert.equal(err.code, 'NETWORK_ERROR');
      return true;
    });
  });

  it('failure 2: slow API throws TIMEOUT', async () => {
    mode = 'timeout';
    const client = createApiClient({ baseUrl, timeoutMs: 100 });
    await assert.rejects(() => client.ping(), (err) => {
      assert.ok(err instanceof ApiClientError);
      assert.equal(err.code, 'TIMEOUT');
      return true;
    });
  });

  it('failure 3: HTTP 500 throws HTTP_ERROR with status and requestId', async () => {
    mode = 'http-500';
    const client = createApiClient({ baseUrl, timeoutMs: 2000 });
    await assert.rejects(() => client.ping(), (err) => {
      assert.ok(err instanceof ApiClientError);
      assert.equal(err.code, 'HTTP_ERROR');
      assert.equal(err.status, 500);
      assert.equal(err.requestId, 'req-test-500');
      return true;
    });
  });

  it('failure 4: malformed JSON throws INVALID_RESPONSE', async () => {
    mode = 'malformed-json';
    const client = createApiClient({ baseUrl, timeoutMs: 2000 });
    await assert.rejects(() => client.ping(), (err) => {
      assert.ok(err instanceof ApiClientError);
      assert.equal(err.code, 'INVALID_RESPONSE');
      return true;
    });
  });

  it('failure 5: DB unavailable returns typed degraded contract instead of crashing', async () => {
    mode = 'db-unavailable';
    const client = createApiClient({ baseUrl, timeoutMs: 2000 });
    const data = await client.ping();
    assert.equal(data.status, 'ok');
    assert.equal(data.database, 'unavailable');
  });

  it('error envelope: surfaces sanitized server message, code, status and body requestId', async () => {
    mode = 'http-429-envelope';
    const client = createApiClient({ baseUrl, timeoutMs: 2000 });
    await assert.rejects(() => client.ping(), (err) => {
      assert.ok(err instanceof ApiClientError);
      assert.equal(err.code, 'HTTP_ERROR');
      assert.equal(err.status, 429);
      assert.equal(err.serverCode, 'AI_QUOTA_EXCEEDED');
      assert.equal(err.requestId, 'req-body-429');
      assert.equal(
        err.message,
        'Daily AI Coach message limit reached. Please try again tomorrow.',
      );
      assert.ok(!/[\u0000-\u001F]/.test(err.message));
      return true;
    });
  });

  it('flat error body: surfaces trimmed message and body requestId', async () => {
    mode = 'http-400-flat-body';
    const client = createApiClient({ baseUrl, timeoutMs: 2000 });
    await assert.rejects(() => client.ping(), (err) => {
      assert.ok(err instanceof ApiClientError);
      assert.equal(err.status, 400);
      assert.equal(err.serverCode, 'INVALID_MESSAGE');
      assert.equal(err.requestId, 'req-flat-400');
      assert.equal(err.message, 'Message must be between 1 and 2000 characters');
      return true;
    });
  });

  it('header requestId takes precedence over body requestId', async () => {
    mode = 'http-400-header-wins';
    const client = createApiClient({ baseUrl, timeoutMs: 2000 });
    await assert.rejects(() => client.ping(), (err) => {
      assert.ok(err instanceof ApiClientError);
      assert.equal(err.requestId, 'req-header-400');
      assert.equal(err.message, 'Invalid request');
      return true;
    });
  });

  it('non-JSON/HTML error body never leaks upstream markup or stack traces', async () => {
    mode = 'http-502-html';
    const client = createApiClient({ baseUrl, timeoutMs: 2000 });
    await assert.rejects(() => client.ping(), (err) => {
      assert.ok(err instanceof ApiClientError);
      assert.equal(err.status, 502);
      assert.equal(err.message, 'Request failed with status 502');
      assert.equal(err.serverCode, undefined);
      assert.equal(err.requestId, undefined);
      return true;
    });
  });

  it('oversized server messages are truncated and control characters removed', async () => {
    mode = 'http-400-long-message';
    const client = createApiClient({ baseUrl, timeoutMs: 2000 });
    await assert.rejects(() => client.ping(), (err) => {
      assert.ok(err instanceof ApiClientError);
      assert.equal(err.status, 400);
      assert.ok(err.message.startsWith('Bad request aaa'));
      assert.ok(err.message.length <= 300);
      assert.ok(err.message.endsWith('...'));
      assert.ok(!/[\u0000-\u001F]/.test(err.message));
      assert.equal(err.serverCode.length, 80);
      return true;
    });
  });
});
