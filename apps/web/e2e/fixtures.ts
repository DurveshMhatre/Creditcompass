import { test as base, expect } from '@playwright/test';

export const isolatedAuthConfigured =
  process.env.E2E_SUPABASE_ISOLATED === 'true' &&
  Boolean(process.env.E2E_EMAIL) &&
  Boolean(process.env.E2E_PASSWORD) &&
  Boolean(process.env.E2E_USER_ID);

export const test = base.extend<{ isolatedAuth: boolean }>({
  isolatedAuth: async ({}, use) => {
    await use(isolatedAuthConfigured);
  },
});

export { expect };
