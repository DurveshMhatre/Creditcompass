import test from 'node:test';
import assert from 'node:assert/strict';
import { getSafeInternalPath, getSafeNotificationRoute } from '../src/lib/safe-route.ts';

test('getSafeInternalPath accepts internal paths and preserves query/hash', () => {
  assert.equal(getSafeInternalPath('/scores'), '/scores');
  assert.equal(getSafeInternalPath('/health/assessment?step=2'), '/health/assessment?step=2');
  assert.equal(getSafeInternalPath('/academy/utilisation#tips'), '/academy/utilisation#tips');
  assert.equal(getSafeInternalPath(' /dashboard '), '/dashboard');
});

test('getSafeInternalPath rejects external, malformed, and traversal values', () => {
  assert.equal(getSafeInternalPath(null), null);
  assert.equal(getSafeInternalPath(''), null);
  assert.equal(getSafeInternalPath('https://evil.example'), null);
  assert.equal(getSafeInternalPath('//evil.example'), null);
  assert.equal(getSafeInternalPath('/\\evil.example'), null);
  assert.equal(getSafeInternalPath('/scores\nLocation: https://evil.example'), null);
  assert.equal(getSafeInternalPath('/scores/../admin'), null);
  assert.equal(getSafeInternalPath('javascript:alert(1)'), null);
  assert.equal(getSafeInternalPath('/post-auth'), null);
  assert.equal(getSafeInternalPath('/sign-in?next=/dashboard'), null);
  assert.equal(getSafeInternalPath('/auth/callback'), null);
  assert.equal(getSafeInternalPath(`/${'a'.repeat(500)}`), null);
});

test('getSafeNotificationRoute only accepts allowlisted product routes', () => {
  assert.equal(getSafeNotificationRoute('/reminders'), '/reminders');
  assert.equal(getSafeNotificationRoute('/academy/utilisation?ref=notification'), '/academy/utilisation?ref=notification');
  assert.equal(getSafeNotificationRoute('/accounts/abc-123'), '/accounts/abc-123');
  assert.equal(getSafeNotificationRoute('/admin/academy'), null);
  assert.equal(getSafeNotificationRoute('/reminders-elsewhere'), null);
  assert.equal(getSafeNotificationRoute('https://evil.example/reminders'), null);
  assert.equal(getSafeNotificationRoute(null), null);
});
