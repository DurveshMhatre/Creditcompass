import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PingResponseSchema } from '@creditcompass/contracts';
import { AppController } from '../dist/app.controller.js';

function createMockReply() {
  return {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(body) {
      this.payload = body;
      return body;
    },
  };
}

describe('AppController health, readiness, and DB-unavailable behavior', () => {
  it('reports liveness ok even when database is unavailable', () => {
    const controller = new AppController({ checkReadiness: async () => 'unavailable' });
    assert.deepEqual(controller.health(), { status: 'ok', service: 'creditcompass-api' });
  });

  it('returns 200 and database ready when DB responds', async () => {
    const controller = new AppController({ checkReadiness: async () => 'ready' });
    const reply = createMockReply();
    await controller.readiness(reply);
    assert.equal(reply.statusCode, 200);
    assert.equal(reply.payload.database, 'ready');
    assert.equal(reply.payload.status, 'ok');
  });

  it('returns 503 and degraded status when DB is unavailable', async () => {
    const controller = new AppController({ checkReadiness: async () => 'unavailable' });
    const reply = createMockReply();
    await controller.readiness(reply);
    assert.equal(reply.statusCode, 503);
    assert.equal(reply.payload.database, 'unavailable');
    assert.equal(reply.payload.status, 'degraded');
  });

  it('ping explicitly reports real database state matching PingResponseSchema', async () => {
    const downCtrl = new AppController({ checkReadiness: async () => 'unavailable' });
    const downPing = await downCtrl.ping();
    assert.equal(PingResponseSchema.safeParse(downPing).success, true);
    assert.equal(downPing.database, 'unavailable');
    assert.deepEqual(downPing.scoreRange, { min: 300, max: 900 });
    assert.equal(downPing.defaults.currency, 'INR');
  });
});
