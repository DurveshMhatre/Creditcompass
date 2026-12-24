import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BadRequestException } from '@nestjs/common';
import { ActionsController } from '../dist/credit/actions.controller.js';

const MOCK_USER = { userId: '11111111-1111-4111-8111-111111111111', role: 'authenticated' };

describe('Phase 3.3 ActionsController — validation guardrails', () => {
  it('rejects invalid category on create', async () => {
    const controller = new ActionsController({});
    await assert.rejects(
      () => controller.create(MOCK_USER, { title: 'Test action', category: 'invalid_cat' }),
      (err) => err instanceof BadRequestException,
    );
  });

  it('rejects invalid UUID param on update and delete', async () => {
    const controller = new ActionsController({});
    await assert.rejects(
      () => controller.update(MOCK_USER, 'not-a-uuid', { expectedVersion: '1', status: 'completed' }),
      (err) => err instanceof BadRequestException,
    );
    await assert.rejects(
      () => controller.remove(MOCK_USER, 'not-a-uuid'),
      (err) => err instanceof BadRequestException,
    );
  });
});
