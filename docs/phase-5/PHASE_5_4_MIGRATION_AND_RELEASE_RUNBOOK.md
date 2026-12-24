# Phase 5.4 — Migration and Release Runbook

**Use:** staging first. This runbook is a checklist, not permission for an agent or CI job to access production. Production migrations/deployments and EAS credential actions are founder-run.

## A. Pre-deployment gates

1. Confirm the target is the intended **staging** Supabase project and Web/API environment. Never test against production data.
2. Confirm separate staging Supabase Auth redirect URLs and synthetic test identities. Do not copy production tokens or user data into staging.
3. Review the environment inventory and populate host/EAS secret stores. Keep real values out of the repository and terminal output.
4. From the repository root, run:
   - `cmd /c "pnpm install --frozen-lockfile"`
   - `cmd /c "pnpm typecheck"`
   - `cmd /c "pnpm lint"`
   - `cmd /c "pnpm test"`
   - `& 'C:\Users\Admin\.local\bin\squawk.exe' db/migrations/0011_admin_audit_log.sql` (or the approved CI version)
   - Web production build only in a sanitized environment with no local `.env.local` file auto-loaded; previous Phase 5.3 build showed Next.js loading that file.
   - Android config/export checks with `EXPO_NO_DOTENV=1` unless a deliberately prepared build environment is supplied.
5. Run DB integration/RLS tests only on a disposable local DB or isolated staging project, with separate restricted-app and owner test credentials. Confirm the app role is non-superuser and `NOBYPASSRLS`.
6. Confirm current host connection/pool limits, API replicas, CORS origins, TLS, log retention, worker enablement, backup feature, and restore procedure with the founder. These are currently unknown.

## B. Migration and RLS ordering

The checked-in schema files currently list migrations `0000` through `0011` and policies `000_roles_and_grants.sql` plus `001` through `012`. Apply any missing schema migrations in numeric order, then role/grant setup, then RLS policies in numeric order. Do not infer the remote project's current state from repository contents; the founder checks the target project before applying.

For the new audit table specifically:

1. Apply `db/migrations/0011_admin_audit_log.sql` after `0010_notification_delivery.sql` succeeds.
2. Confirm `public.admin_audit_log` exists.
3. Apply `db/policies/012_admin_audit_rls.sql` after the table exists and `creditcompass_app` is present.
4. Verify table RLS is both enabled and forced; app role has SELECT/INSERT only; non-admin insert/read attempts fail; admin access works under transaction-local `app.current_user_id`.

Migration `0011` intentionally contains no secondary indexes. Supabase's SQL runner wraps editor scripts in a transaction, where `CREATE INDEX CONCURRENTLY` is invalid. Add indexes later through a separately designed migration if query-volume evidence warrants them. `012` is idempotent by dropping/recreating its named policies; execute it only after `0011` succeeds.

Do not issue `DROP`, `TRUNCATE`, or unbounded `DELETE`/`UPDATE` as a rollback. These changes are additive. If a deployment reveals a defect, pause dependent rollout, preserve evidence, and prepare a reviewed forward-only corrective migration. The founder applies any hosted migration.

## C. Backup, recovery, and RLS evidence

- Supabase plan, PITR/backup availability, retention, and project-level backup settings are **not confirmed**. No RPO/RTO is promised in this runbook.
- Before production release, the founder should identify the actual backup mechanism/retention, take or verify an eligible backup, restore it into a non-production project/database, and record observed restore duration and data-loss window. Set RPO/RTO only from that evidence and the chosen plan.
- RLS verification must use synthetic User A/User B fixtures and the restricted app role; owner credentials may seed/inspect only the disposable test DB. Do not use production accounts or app data for tests.
- The 5.3 account-deletion/RLS integration test was skipped in the previous local run because the disposable database was unavailable. Re-run it before claiming deletion/audit RLS verified.

## D. Staging deployment and health checks

1. Deploy API and Web to staging with separate variables. Keep `NOTIFICATION_WORKER_ENABLED=false`, `NOTIFICATION_EMAIL_ENABLED=false`, and `NOTIFICATION_PUSH_ENABLED=false` until the staging provider, approved recipient/device, and worker placement are ready.
2. Confirm API liveness `GET /healthz`, database readiness `GET /healthz/ready`, and `GET /api/v1/ping`. Readiness should return 503 when DB is unavailable; liveness must remain available.
3. Verify CORS accepts only the staging Web origin; verify HTTPS and response security headers. Confirm auth works against the staging Supabase issuer/JWKS and no production project is used.
4. Exercise read-only Web/mobile routes, then synthetic authenticated mutation/RLS journeys. Verify graceful shutdown by sending SIGTERM in staging and confirming the API closes its pool and worker interval without accepting new work indefinitely.
5. Do not enable email in production with the current `NOTIFICATION_EMAIL_TEST_RECIPIENT` mechanism. Production per-user recipient sourcing requires an approved implementation first.

## E. Android internal release process (founder-run)

- `apps/mobile/app.json` records version `0.1.0`, Android `versionCode` `1`, package `com.creditcompass.app`, scheme `creditcompass`, launcher/adaptive icon, splash asset, and the existing notifications plugin. `icon.png`, `adaptive-icon.png`, and `splash.png` are brand-mark crops derived from the supplied Android logo; the icon crops omit tagline text for legibility.
- `apps/mobile/eas.json` defines `development` (internal APK), `preview` (internal APK), and `production` (AAB) profiles. The profiles do not contain credentials, project IDs, or public environment values.
- Before any EAS build, the founder creates/links the EAS project and manages credentials in EAS; configure separate EAS environments with only the required public `EXPO_PUBLIC_*` values. Record the generated EAS project ID in founder-managed config only after confirmation; it is deliberately not fabricated here.
- Configure Supabase Auth redirect allowlists for Web callback `/auth/callback` and Android `creditcompass://auth/callback`; verify Google OAuth provider settings in the isolated project.
- Build an internal development/preview APK first, install it, verify startup/auth/API HTTPS/notifications-disabled behavior, and preserve the AAB/signing provenance. Do not publish or submit to Google Play in this phase.

## F. Production go/no-go

Release only when the founder confirms hosting topology, Supabase plan and restore evidence, staging smoke/RLS results, production CORS/TLS/auth configuration, notification policy, EAS signing, user support owner, and rollback/roll-forward contact. No automatic production DB migration from CI. Record the deployment/migration operator, timestamps, artifact identifiers, and post-deploy health results outside this repository's secret values.
