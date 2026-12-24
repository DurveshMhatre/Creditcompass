import { isolatedAuthConfigured, test, expect } from './fixtures';

const testEmail = process.env.E2E_EMAIL ?? '';
const testPassword = process.env.E2E_PASSWORD ?? '';

test('Journey A — unauthenticated protected pages return to sign-in', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/sign-in(?:\?|$)/);
  await expect(page.getByRole('heading', { name: 'Sign in to CreditCompass' })).toBeVisible();
});

test('Public sign-in page renders without exposing error details', async ({ page }) => {
  await page.goto('/sign-in');
  await expect(page.getByRole('heading', { name: 'Sign in to CreditCompass' })).toBeVisible();
  await expect(page.getByLabel('Email address')).toBeVisible();
  await expect(page.locator('#signin-password')).toBeVisible();
});

test.describe('Read-only authenticated journeys (isolated Supabase account only)', () => {
  test.skip(!isolatedAuthConfigured, 'Requires an explicitly isolated Supabase test project/account');

  test.beforeEach(async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Email address').fill(testEmail);
    await page.locator('#signin-password').fill(testPassword);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL(/\/(dashboard|onboarding)(?:[/?#]|$)/, { timeout: 45_000 });
  });

  test('Journey B — returning user dashboard loads from local API', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByText('Credit Health')).toBeVisible();
    await expect(page.getByText('Action Tracker')).toBeVisible();
  });

  test('Journey C — score page preserves range and honest source labels', async ({ page }) => {
    await page.goto('/scores');
    await expect(page.getByText('Credit Score Tracker')).toBeVisible();
    await expect(page.getByText(/Score \(300–900\)/)).toBeVisible();
    await expect(page.getByText('Not officially verified by CreditCompass')).toBeVisible();
    await expect(page.getByText('User-Provided')).toBeVisible();
  });

  test('Journey D — account workspace uses INR and loads synthetic local fixtures', async ({ page }) => {
    await page.goto('/accounts');
    await expect(page.getByText('Credit Accounts')).toBeVisible();
    await expect(page.getByText(/₹|INR/).first()).toBeVisible();
  });

  test('Journey E — reminders and notification preferences load without mutations', async ({ page }) => {
    await page.goto('/reminders');
    await expect(page.getByText('Reminders')).toBeVisible();
    await page.goto('/notifications');
    await expect(page.getByText('Notifications')).toBeVisible();
    await expect(page.getByText(/in-app/i).first()).toBeVisible();
  });

  test('Journey F — AI Coach remains usable as a degraded educational feature', async ({ page }) => {
    await page.goto('/coach');
    await expect(page.getByText('AI Credit Coach')).toBeVisible();
    // This journey does not send prompts or invoke a real provider.
  });

  test('Journey G — Action Tracker loads with documented status filters', async ({ page }) => {
    await page.goto('/actions');
    await expect(page.getByText('Action Tracker')).toBeVisible();
    await expect(page.getByRole('button', { name: /all/i })).toBeVisible();
  });
});
