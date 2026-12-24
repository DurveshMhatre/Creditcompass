import { openDisposableOwnerPool, resetE2EUser, validateE2EUserId } from './reset.mjs';

async function runSeed() {
  if (process.env.E2E_SUPABASE_ISOLATED !== 'true') {
    throw new Error('E2E_SUPABASE_ISOLATED=true is required; production auth projects are forbidden');
  }
  const userId = validateE2EUserId(process.env.E2E_USER_ID);
  const pool = await openDisposableOwnerPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await resetE2EUser(client, userId);

    await client.query(
      `INSERT INTO public.user_profiles (id, display_name, onboarding_completed_at)
       VALUES ($1::uuid, 'Synthetic E2E User', now())`,
      [userId],
    );
    await client.query(
      `INSERT INTO public.user_goals (user_id, goal_code)
       VALUES ($1::uuid, 'improve_credit_health')`,
      [userId],
    );
    await client.query(
      `INSERT INTO public.onboarding_responses (user_id, credit_situation)
       VALUES ($1::uuid, 'know_score')`,
      [userId],
    );
    await client.query(
      `INSERT INTO public.credit_scores
         (user_id, score, provider, score_source, recorded_at, note)
       VALUES ($1::uuid, 684, 'Synthetic E2E source', 'user_provided', now(),
               'Synthetic E2E fixture; not a bureau score')`,
      [userId],
    );
    await client.query(
      `INSERT INTO public.credit_accounts
         (user_id, account_type, provider_name, display_name, credit_limit_paise,
          outstanding_balance_paise, currency, due_day, account_status, is_sample, note)
       VALUES ($1::uuid, 'credit_card', 'Synthetic issuer', 'E2E Synthetic Card',
               10000000, 2000000, 'INR', 15, 'active', false,
               'Synthetic E2E fixture; not a real account')`,
      [userId],
    );
    await client.query(
      `INSERT INTO public.credit_actions (user_id, title, category, priority, status, note)
       VALUES ($1::uuid, 'E2E synthetic payment review', 'payment_habits', 'medium', 'todo',
               'Synthetic test fixture')`,
      [userId],
    );
    const dueDate = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    await client.query(
      `INSERT INTO public.reminders
         (user_id, title, reminder_type, next_due_date, recurrence, remind_days_before,
          amount_paise, currency, autopay_enabled, status, note)
       VALUES ($1::uuid, 'E2E synthetic reminder', 'payment_due', $2, 'once', 3,
               1500000, 'INR', false, 'active', 'Synthetic test fixture')`,
      [userId, dueDate],
    );
    await client.query(
      'INSERT INTO public.notification_preferences (user_id) VALUES ($1::uuid)',
      [userId],
    );
    await client.query(
      'INSERT INTO public.ai_consents (user_id, personalized_context_enabled) VALUES ($1::uuid, false)',
      [userId],
    );
    await client.query('COMMIT');
    console.log('Synthetic E2E fixtures seeded successfully.');
  } catch {
    await client.query('ROLLBACK').catch(() => undefined);
    throw new Error('E2E seed failed; confirm the local test schema is migrated through the required feature tables.');
  } finally {
    client.release();
    await pool.end();
  }
}

runSeed().catch((error) => {
  console.error(error instanceof Error ? error.message : 'E2E seed failed');
  process.exitCode = 1;
});
