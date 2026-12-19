import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MeController } from '../dist/auth/me.controller.js';

describe('MeController — verified JWT identity endpoint', () => {
  it('returns only verified userId and role from @CurrentUser', () => {
    const controller = new MeController();
    const result = controller.getMe({
      userId: '11111111-1111-4111-8111-111111111111',
      role: 'authenticated',
    });
    assert.deepEqual(result, {
      userId: '11111111-1111-4111-8111-111111111111',
      role: 'authenticated',
    });
  });
});
