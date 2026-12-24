import { defineConfig } from '@playwright/test';

function localOrigin(name: string, fallback: string): string {
  const value = process.env[name] ?? fallback;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid local Web/API URL`);
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (!['127.0.0.1', 'localhost', '::1'].includes(host)) {
    throw new Error(`${name} must point to a loopback host; production and remote hosts are forbidden`);
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(`${name} must use HTTP or HTTPS`);
  }
  return parsed.origin;
}

function localDatabaseName(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} must identify the disposable local PostgreSQL database`);
  const parsed = new URL(value);
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  if (!['127.0.0.1', 'localhost', '::1'].includes(host)) {
    throw new Error(`${name} must use loopback; production and remote DB hosts are forbidden`);
  }
  if (!/(e2e|test|disposable|local)/i.test(database) || ['postgres', 'template0', 'template1'].includes(database)) {
    throw new Error(`${name} must target a dedicated test/disposable database`);
  }
  return database;
}

const webOrigin = localOrigin('E2E_WEB_BASE_URL', 'http://127.0.0.1:3000');
// Validate the API target and DB URL even though Web screens call the API through their shared client.
localOrigin('E2E_API_BASE_URL', 'http://127.0.0.1:4000');
localDatabaseName('E2E_API_DATABASE_URL');

/**
 * Servers are intentionally started outside Playwright so operators can launch
 * them from a clean, explicitly configured environment without auto-loading a
 * developer .env.local file. All URLs are restricted to loopback.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  reporter: 'list',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: webOrigin,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    headless: true,
  },
});
