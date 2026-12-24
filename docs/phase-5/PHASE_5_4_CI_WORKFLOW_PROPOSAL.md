# Phase 5.4 — Protected CI Workflow Proposal

**Protected target:** `.github/workflows/ci.yml` (not edited by the agent). This is a proposal for the founder to review and apply.

## Findings from the current workflow

- It runs frozen install, build, lint, typecheck, unit/security tests, a local PostgreSQL RLS job, guardrails, gitleaks, Semgrep, and squawk.
- Its PostgreSQL job currently stops migrations at `0009_ai_coach.sql` and policies at `010_ai_coach_rls.sql`; Phase 5.2/5.3 files `0010_notification_delivery.sql`, `0011_admin_audit_log.sql`, `011_notification_delivery_rls.sql`, and `012_admin_audit_rls.sql` are missing.
- `pnpm test` does not invoke the Phase 5.3 tests because `apps/api/package.json` was outside that approval. Execute those tests directly in CI until a separate package-script approval is granted.
- Current CI does not contain production deployment or automatic hosted migration steps. Keep it that way; production migrations remain founder-run.

## Proposed PostgreSQL job additions

In the existing disposable PostgreSQL service, after `0009` and before policies:

```yaml
- psql -h 127.0.0.1 -U postgres -d creditcompass_test_ci -v ON_ERROR_STOP=1 -f db/migrations/0010_notification_delivery.sql
- psql -h 127.0.0.1 -U postgres -d creditcompass_test_ci -v ON_ERROR_STOP=1 -f db/migrations/0011_admin_audit_log.sql
```

After `010_ai_coach_rls.sql`, append:

```yaml
- psql -h 127.0.0.1 -U postgres -d creditcompass_test_ci -v ON_ERROR_STOP=1 -f db/policies/011_notification_delivery_rls.sql
- psql -h 127.0.0.1 -U postgres -d creditcompass_test_ci -v ON_ERROR_STOP=1 -f db/policies/012_admin_audit_rls.sql
```

The `creditcompass_app` role must exist before applying RLS policies. `0011_admin_audit_log.sql` intentionally has no `CREATE INDEX CONCURRENTLY`, so the migration remains transaction-compatible with Supabase SQL Editor and CI runners.

## Proposed test additions

Continue running the existing `pnpm --filter @creditcompass/api run test:rls` suite. Add direct calls for tests not covered by that script:

```yaml
- name: API security and account-deletion RLS regression tests
  env:
    CC_TEST_DATABASE_URL: postgresql://creditcompass_app:ci_app_local_only@127.0.0.1:5432/creditcompass_ci
    CC_TEST_OWNER_URL: postgresql://postgres:ci_local_only_password@127.0.0.1:5432/creditcompass_ci
  run: node --test apps/api/test/security-hardening.test.mjs apps/api/test/account-deletion-rls.test.mjs apps/api/test/notifications-rls.test.mjs
```

Before using that exact step, rename the disposable service DB from `creditcompass_ci` to `creditcompass_test_ci` (including `POSTGRES_DB` and every `psql -d` target), then verify the test DB role/password and table privileges. The account-deletion test deliberately requires a loopback database name containing `test`, `disposable`, or `local`, and performs only fixture-scoped cleanup. Keep all values disposable and local to the job.

## Other recommended workflow review

- Run Web typecheck and unit tests as today; run a production Web build only with sanitized build env so no developer `.env.local` file is loaded by Next.
- Run an Expo config validation/Android Metro export without EAS secrets. EAS signing/build and Play Store submission are not CI tasks in this proposal.
- Keep `squawk` on all migrations and preserve the repository's documented baseline warning policy; the `0011` migration currently reports zero issues.
- Keep secret scanning, SAST, and guardrails checks. Do not introduce production credentials to CI.
- If deployment automation is later proposed, require protected-environment approval, artifact promotion from staging, and no automatic production DB migration. That requires a separate founder-reviewed workflow change.
