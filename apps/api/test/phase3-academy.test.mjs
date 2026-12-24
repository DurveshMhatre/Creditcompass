import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AdminAcademyController } from '../dist/academy/academy.controller.js';
import { AdminGuard } from '../dist/auth/admin.guard.js';

const MOCK_USER = { userId: '11111111-1111-4111-8111-111111111111', role: 'authenticated' };

function makeExecCtx(user) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ authUser: user }),
    }),
  };
}

describe('Phase 3.5 Credit Academy & AdminGuard security tests', () => {
  it('AdminGuard denies regular users (app_role = user) with 403 Forbidden', async () => {
    const mockDb = {
      withUserContext: async () => [{ appRole: 'user' }],
    };
    const guard = new AdminGuard(mockDb);
    await assert.rejects(
      () => guard.canActivate(makeExecCtx(MOCK_USER)),
      (err) => err instanceof ForbiddenException,
    );
  });

  it('AdminGuard allows admin users (app_role = admin)', async () => {
    const mockDb = {
      withUserContext: async () => [{ appRole: 'admin' }],
    };
    const guard = new AdminGuard(mockDb);
    assert.equal(await guard.canActivate(makeExecCtx(MOCK_USER)), true);
  });

  it('AdminAcademyController rejects invalid slug characters', async () => {
    const controller = new AdminAcademyController({});
    await assert.rejects(
      () =>
        controller.create(MOCK_USER, {
          slug: 'INVALID SLUG!!',
          title: 'Valid title',
          summary: 'Valid summary text',
          categorySlug: 'utilisation',
          bodyMarkdown: 'Some valid body content here.',
        }),
      (err) => err instanceof BadRequestException,
    );
  });
});
