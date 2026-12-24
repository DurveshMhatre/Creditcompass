import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
  isChannelEnabledForCategory,
  retryDelaySeconds,
  sanitizeCategoryPreferences,
  serializePreferences,
} from '../dist/notifications/notification-preferences.js';
import { sanitizeChannelReason } from '../dist/notifications/channels/channel.interface.js';
import { EmailChannel } from '../dist/notifications/channels/email.channel.js';
import { ExpoPushChannel } from '../dist/notifications/channels/expo-push.channel.js';
import { InAppChannel } from '../dist/notifications/channels/in-app.channel.js';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function mockFetch(handler) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return handler(String(url), init);
  };
  return calls;
}

describe('notification preference resolution', () => {
  it('sanitizes unknown categories, channels, and non-boolean values', () => {
    const cleaned = sanitizeCategoryPreferences({
      reminder_due: { inApp: false, email: true, push: 'yes', bogus: true },
      reminder_upcoming: { push: true },
      system: { email: 1 },
      unknown_category: { inApp: true },
      admin: true,
    });
    assert.deepEqual(cleaned, {
      reminder_due: { inApp: false, email: true },
      reminder_upcoming: { push: true },
    });
    assert.deepEqual(sanitizeCategoryPreferences(null), {});
    assert.deepEqual(sanitizeCategoryPreferences(['x']), {});
  });

  it('uses channel defaults and lets category overrides win', () => {
    const defaults = { inAppEnabled: true, emailEnabled: false, pushEnabled: false, categoryPreferences: {} };
    assert.equal(isChannelEnabledForCategory(defaults, 'reminder_due', 'in_app'), true);
    assert.equal(isChannelEnabledForCategory(defaults, 'reminder_due', 'email'), false);
    assert.equal(isChannelEnabledForCategory(defaults, 'reminder_due', 'push'), false);

    const enabled = { ...defaults, emailEnabled: true, categoryPreferences: {} };
    assert.equal(isChannelEnabledForCategory(enabled, 'reminder_due', 'email'), true);

    const overridden = {
      ...defaults,
      pushEnabled: true,
      categoryPreferences: {
        reminder_due: { push: false, email: true },
        reminder_upcoming: { inApp: false },
      },
    };
    assert.equal(isChannelEnabledForCategory(overridden, 'reminder_due', 'push'), false);
    assert.equal(isChannelEnabledForCategory(overridden, 'reminder_due', 'email'), true);
    assert.equal(isChannelEnabledForCategory(overridden, 'reminder_upcoming', 'in_app'), false);
    assert.equal(isChannelEnabledForCategory(overridden, 'reminder_upcoming', 'push'), true);
    assert.equal(isChannelEnabledForCategory(overridden, 'system', 'push'), true);

    // No stored row => schema defaults (in-app only).
    assert.equal(isChannelEnabledForCategory(null, 'system', 'in_app'), true);
    assert.equal(isChannelEnabledForCategory(null, 'system', 'email'), false);
  });

  it('serializes defaults when no row exists', () => {
    assert.deepEqual(serializePreferences(null), {
      inAppEnabled: true,
      emailEnabled: false,
      pushEnabled: false,
      defaultDaysBefore: 5,
      categoryPreferences: {},
      updatedAt: null,
    });
  });

  it('backs off exponentially and caps the retry delay', () => {
    assert.equal(retryDelaySeconds(1, 60), 60);
    assert.equal(retryDelaySeconds(2, 60), 120);
    assert.equal(retryDelaySeconds(3, 60), 240);
    assert.equal(retryDelaySeconds(20, 60), 86_400);
  });

  it('strips control characters and bounds channel reasons', () => {
    assert.equal(sanitizeChannelReason('  provider\n\tfailed  '), 'provider failed');
    assert.equal(sanitizeChannelReason('x'.repeat(400)).length, 300);
    assert.equal(sanitizeChannelReason(undefined), undefined);
    assert.equal(sanitizeChannelReason('   '), undefined);
  });
});

describe('channel adapters', () => {
  const target = {
    userId: '11111111-1111-4111-8111-111111111111',
    notificationId: '33333333-3333-4333-8333-333333333333',
    category: 'reminder_due',
    title: 'Reminder due: HDFC Regalia',
    body: 'Due date 2026-12-22 · ₹1,23,450.00.',
    linkHref: '/reminders',
    pushTokens: undefined,
  };

  it('in-app channel reports sent without network access', async () => {
    const calls = mockFetch(() => {
      throw new Error('should not fetch');
    });
    const channel = new InAppChannel();
    assert.equal(channel.isConfigured(), true);
    assert.deepEqual(await channel.send(target), { status: 'sent' });
    assert.equal(calls.length, 0);
  });

  it('email channel skips when disabled or no recipient is configured', async () => {
    const disabled = new EmailChannel({ enabled: false, timeoutMs: 1000 });
    assert.equal(disabled.isConfigured(), false);
    assert.deepEqual(await disabled.send(target), {
      status: 'skipped',
      reason: 'email_not_configured',
      retryable: false,
    });

    const noRecipient = new EmailChannel({
      enabled: true,
      providerUrl: 'https://mail.example.test/send',
      from: 'no-reply@example.test',
      timeoutMs: 1000,
    });
    assert.deepEqual(await noRecipient.send(target), {
      status: 'skipped',
      reason: 'no_recipient',
      retryable: false,
    });
  });

  it('email channel sends a generic payload without financial details', async () => {
    const calls = mockFetch(
      () => new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 }),
    );
    const channel = new EmailChannel({
      enabled: true,
      providerUrl: 'https://mail.example.test/send',
      apiKey: 'test-key',
      from: 'no-reply@example.test',
      testRecipient: 'founder-test@example.test',
      timeoutMs: 1000,
    });
    const outcome = await channel.send(target);
    assert.deepEqual(outcome, { status: 'sent' });
    assert.equal(calls.length, 1);
    const payload = JSON.parse(calls[0].init.body);
    assert.deepEqual(payload.to, ['founder-test@example.test']);
    assert.ok(!payload.text.includes('1,23,450'));
    assert.ok(!payload.text.includes('HDFC'));
    assert.ok(!payload.subject.includes('HDFC'));
    assert.equal(calls[0].init.headers.Authorization, 'Bearer test-key');
  });

  it('email channel classifies retryable and non-retryable failures', async () => {
    const make = () =>
      new EmailChannel({
        enabled: true,
        providerUrl: 'https://mail.example.test/send',
        from: 'no-reply@example.test',
        testRecipient: 'founder-test@example.test',
        timeoutMs: 1000,
      });

    mockFetch(() => new Response('nope', { status: 503 }));
    assert.deepEqual(await make().send(target), {
      status: 'failed',
      reason: 'email_http_503',
      retryable: true,
    });

    mockFetch(() => new Response('bad', { status: 400 }));
    assert.deepEqual(await make().send(target), {
      status: 'failed',
      reason: 'email_http_400',
      retryable: false,
    });

    globalThis.fetch = async () => {
      const err = new Error('timed out');
      err.name = 'TimeoutError';
      throw err;
    };
    assert.deepEqual(await make().send(target), {
      status: 'failed',
      reason: 'email_timeout',
      retryable: true,
    });
  });

  it('expo push channel skips when disabled or when no tokens exist', async () => {
    const disabled = new ExpoPushChannel({ enabled: false, endpoint: 'https://push.example.test', timeoutMs: 1000 });
    assert.equal(disabled.isConfigured(), false);
    assert.deepEqual(await disabled.send({ ...target, pushTokens: ['ExponentPushToken[abc12345]'] }), {
      status: 'skipped',
      reason: 'push_not_configured',
      retryable: false,
    });

    const enabled = new ExpoPushChannel({ enabled: true, endpoint: 'https://push.example.test', timeoutMs: 1000 });
    assert.deepEqual(await enabled.send({ ...target, pushTokens: [] }), {
      status: 'skipped',
      reason: 'no_push_tokens',
      retryable: false,
    });
  });

  it('expo push channel sends generic payloads and reports unregistered tokens', async () => {
    const calls = mockFetch(
      () =>
        new Response(
          JSON.stringify({
            data: [
              { status: 'ok', id: 't1' },
              { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
            ],
          }),
          { status: 200 },
        ),
    );
    const channel = new ExpoPushChannel({ enabled: true, endpoint: 'https://push.example.test', timeoutMs: 1000 });
    const outcome = await channel.send({
      ...target,
      pushTokens: ['ExponentPushToken[aaaaaaaa]', 'ExponentPushToken[bbbbbbbb]'],
    });
    assert.equal(outcome.status, 'sent');
    assert.deepEqual(outcome.invalidTokens, ['ExponentPushToken[bbbbbbbb]']);

    const payload = JSON.parse(calls[0].init.body);
    assert.equal(payload.length, 2);
    for (const message of payload) {
      assert.ok(!message.body.includes('1,23,450'));
      assert.ok(!message.title.includes('HDFC'));
      assert.equal(message.data.linkHref, '/reminders');
      assert.equal(message.data.notificationId, target.notificationId);
    }
  });

  it('expo push channel fails closed when all tickets are invalid', async () => {
    mockFetch(
      () =>
        new Response(
          JSON.stringify({ data: [{ status: 'error', details: { error: 'DeviceNotRegistered' } }] }),
          { status: 200 },
        ),
    );
    const channel = new ExpoPushChannel({ enabled: true, endpoint: 'https://push.example.test', timeoutMs: 1000 });
    const outcome = await channel.send({ ...target, pushTokens: ['ExponentPushToken[deadbeef]'] });
    assert.equal(outcome.status, 'failed');
    assert.equal(outcome.retryable, false);
    assert.deepEqual(outcome.invalidTokens, ['ExponentPushToken[deadbeef]']);
  });

  it('expo push channel classifies HTTP errors', async () => {
    const make = () =>
      new ExpoPushChannel({ enabled: true, endpoint: 'https://push.example.test', timeoutMs: 1000 });

    mockFetch(() => new Response('slow down', { status: 429 }));
    assert.deepEqual(await make().send({ ...target, pushTokens: ['ExponentPushToken[abc12345]'] }), {
      status: 'failed',
      reason: 'push_http_429',
      retryable: true,
    });

    mockFetch(() => new Response('bad request', { status: 400 }));
    assert.deepEqual(await make().send({ ...target, pushTokens: ['ExponentPushToken[abc12345]'] }), {
      status: 'failed',
      reason: 'push_http_400',
      retryable: false,
    });

    globalThis.fetch = async () => {
      const err = new Error('timed out');
      err.name = 'AbortError';
      throw err;
    };
    assert.deepEqual(await make().send({ ...target, pushTokens: ['ExponentPushToken[abc12345]'] }), {
      status: 'failed',
      reason: 'push_timeout',
      retryable: true,
    });
  });
});
