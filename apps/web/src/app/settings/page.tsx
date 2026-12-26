import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { SignOutButton } from '@/components/SignOutButton';
import { Icon, PageSection } from '@/components/StitchUI';
import { ThemeToggle } from '@/components/ThemeToggle';
import { getSupabaseServerClient } from '@/lib/supabase/server';

const PREFERENCE_LINKS = [
  {
    href: '/notifications',
    icon: 'notifications',
    title: 'Notification preferences',
    description: 'Choose in-app, email and push channels and review category overrides.',
  },
  {
    href: '/profile',
    icon: 'account_circle',
    title: 'Personal details',
    description: 'Update your display name and optional Indian mobile number.',
  },
  {
    href: '/forgot-password',
    icon: 'lock_reset',
    title: 'Password',
    description: 'Password changes are handled securely by Supabase Auth via a reset link.',
  },
];

export default async function SettingsPage() {
  const supabase = await getSupabaseServerClient();
  let email: string | null = null;

  if (supabase) {
    const { data, error } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (error || typeof claims?.sub !== 'string') {
      redirect('/sign-in?next=/settings');
    }
    email = typeof claims.email === 'string' ? claims.email : null;
  }

  return (
    <AppShell
      title="Settings"
      subtitle="Control your notifications, account details and privacy options."
    >
      <div className="grid grid-cols-1 gap-lg lg:grid-cols-3">
        <div className="flex flex-col gap-lg lg:col-span-2">
          <PageSection
            title="Account & preferences"
            subtitle={email ? `Signed in as ${email}` : 'Add Supabase public keys to apps/web/.env.local to load account details.'}
          >
            <div className="flex flex-col divide-y divide-border">
              {PREFERENCE_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-md py-md first:pt-0 last:pb-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary-container text-primary">
                    <Icon name={item.icon} className="text-[20px]" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-label text-label-lg text-on-surface">{item.title}</span>
                    <span className="font-body text-body-sm text-on-surface-variant">{item.description}</span>
                  </span>
                  <Icon name="chevron_right" className="text-[20px] text-on-surface-variant" />
                </Link>
              ))}
            </div>
          </PageSection>

          <PageSection
            title="Appearance"
            subtitle="Choose how CreditCompass looks on this device. System follows your OS light or dark setting."
            icon="palette"
          >
            <ThemeToggle />
          </PageSection>

          <PageSection
            title="Security & privacy"
            subtitle="Authenticator-app two-factor authentication and your active browser session."
            icon="shield"
          >
            <div className="flex flex-col gap-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md rounded-xl border border-border glass-soft p-md">
                <div className="flex items-start gap-sm">
                  <Icon name="verified_user" className="mt-0.5 text-[22px] text-secondary-text" />
                  <div>
                    <p className="font-label text-label-lg text-on-surface">Account protection</p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Set up an authenticator app (TOTP) for two-factor authentication and review the
                      browser currently signed in to your account.
                    </p>
                  </div>
                </div>
                <Link
                  href="/security"
                  className="shrink-0 inline-flex items-center justify-center gap-xs rounded-full bg-primary px-md py-sm min-h-[40px] font-label text-label-md text-on-primary hover:opacity-95"
                >
                  Open Security &amp; Privacy
                  <Icon name="arrow_forward" className="text-[16px]" />
                </Link>
              </div>

              <div className="flex items-start gap-sm rounded-xl border border-border glass-soft p-md">
                <Icon name="info" className="mt-0.5 text-[20px] text-secondary-text shrink-0" />
                <p className="font-body text-body-sm text-on-surface-variant">
                  CreditCompass does not connect to a credit bureau. Scores and reports you see are
                  self-reported or clearly labelled illustrative samples. On Android, the mobile app also
                  supports fingerprint app lock.
                </p>
              </div>
            </div>
          </PageSection>
        </div>

        <div className="flex flex-col gap-lg">
          <PageSection title="Region & currency" subtitle="Configured for Indian credit tracking.">
            <dl className="flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-sm">
                <dt className="font-body text-body-sm text-on-surface-variant">Country</dt>
                <dd className="font-label text-label-md text-on-surface">India</dd>
              </div>
              <div className="flex items-center justify-between gap-sm">
                <dt className="font-body text-body-sm text-on-surface-variant">Currency</dt>
                <dd className="font-label text-label-md text-on-surface">INR (₹)</dd>
              </div>
              <div className="flex items-center justify-between gap-sm">
                <dt className="font-body text-body-sm text-on-surface-variant">Timezone</dt>
                <dd className="font-label text-label-md text-on-surface">Asia/Kolkata</dd>
              </div>
            </dl>
          </PageSection>

          <PageSection title="Session" subtitle="Sign out of this browser.">
            <SignOutButton />
          </PageSection>

          <div className="rounded-lg border border-border glass-soft p-md">
            <p className="font-label text-label-lg text-on-surface">Delete account</p>
            <p className="mt-xs font-body text-body-sm text-on-surface-variant">
              Account deletion is unavailable in this build. The approved production identity-removal procedure is
              not active, so no irreversible action is offered here.
            </p>
            <button
              type="button"
              disabled
              aria-label="Account deletion is unavailable in this build"
              className="mt-sm inline-flex min-h-[44px] items-center justify-center rounded border border-border glass-soft px-md py-sm font-label text-label-lg text-on-surface-variant opacity-60"
            >
              Delete account — unavailable
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
