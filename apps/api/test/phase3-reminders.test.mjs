import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BadRequestException } from '@nestjs/common';
import {
  NotificationsController,
  RemindersController,
  advanceDueDate,
} from '../dist/credit/reminders.controller.js';

const MOCK_USER = { userId: '11111111-1111-4111-8111-111111111111', role: 'authenticated' };

describe('Phase 3.4 Reminders & Notifications — validation & recurrence math', () => {
  it('advances monthly and weekly dates safely across month ends', () => {
    assert.equal(advanceDueDate('2027-01-31', 'monthly'), '2027-02-28');
    assert.equal(advanceDueDate('2026-12-28', 'weekly'), '2027-01-04');
  });

  it('rejects invalid lead days and invalid UUID params', async () => {
    const reminders = new RemindersController({});
    const notifs = new NotificationsController({});
    await assert.rejects(
      () =>
        reminders.create(MOCK_USER, {
          title: 'Card bill',
          nextDueDate: '2026-12-28',
          remindDaysBefore: 99,
        }),
      (err) => err instanceof BadRequestException,
    );
    await assert.rejects(
      () => notifs.markRead(MOCK_USER, 'invalid-uuid'),
      (err) => err instanceof BadRequestException,
    );
  });
});
