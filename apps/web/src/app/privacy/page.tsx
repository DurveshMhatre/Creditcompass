import Link from 'next/link';
import { BrandLockup } from '@/components/StitchUI';

export const metadata = {
  title: 'Privacy Policy — CreditCompass',
  description: 'How CreditCompass collects, uses, protects, and deletes your information.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <header className="max-w-3xl mx-auto px-6 py-6 flex items-center justify-between gap-4">
        <Link href="/" className="inline-flex items-center" aria-label="CreditCompass home">
          <BrandLockup size={32} />
        </Link>
        <div className="flex items-center gap-4 text-label-md font-label">
          <Link href="/terms" className="text-on-surface-variant hover:text-on-surface">
            Terms
          </Link>
          <Link href="/sign-in" className="text-primary hover:underline">
            Sign in
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 pb-16">
        <article className="glass rounded-2xl border border-border p-6 sm:p-10 space-y-6">
          <div className="space-y-2 border-b border-border/70 pb-5">
            <h1 className="font-headline text-headline-lg text-on-surface">Privacy Policy</h1>
            <p className="font-body text-body-sm text-on-surface-variant">
              Effective date: 26 December 2026 · CreditCompass (India)
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm text-on-surface">1. Who we are</h2>
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              CreditCompass is an educational credit-health platform built for Indian users.
              CreditCompass is <strong>not</strong> a credit bureau, lender, bank, or financial
              advisor, and does not pull official credit reports from CIBIL, Experian, Equifax, or
              CRIF.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm text-on-surface">2. Information we collect</h2>
            <ul className="list-disc pl-5 space-y-1.5 font-body text-body-md text-on-surface-variant leading-relaxed">
              <li>
                <strong>Account information:</strong> Email address, display name, and optional
                mobile number provided during sign-up or Google Sign-In.
              </li>
              <li>
                <strong>Optional credit-health data:</strong> Self-assessment answers, manually
                entered credit scores, optional account balances/limits, reminders, action items,
                and report-issue notes you choose to record.
              </li>
              <li>
                <strong>Device session metadata:</strong> A random per-device key, platform
                (`web`, `android`, or `ios`), device label, and last-active timestamp to display
                your active signed-in devices.
              </li>
              <li>
                <strong>AI Coach (optional):</strong> Educational questions you ask. Personalised
                context is only included if you explicitly enable personalisation.
              </li>
            </ul>
            <p className="font-body text-body-sm text-on-surface-variant leading-relaxed">
              We never ask for bank account numbers, full card numbers, CVVs, net-banking logins,
              or credit bureau passwords.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm text-on-surface">3. How we use your data</h2>
            <ul className="list-disc pl-5 space-y-1.5 font-body text-body-md text-on-surface-variant leading-relaxed">
              <li>Authenticate your account securely (including optional authenticator-app 2FA).</li>
              <li>Show your personal credit tracking, deterministic insights, reminders, and plans.</li>
              <li>Sync active sessions across your signed-in Web and Android devices.</li>
              <li>Monitor service reliability and prevent abuse (without logging passwords or secrets).</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm text-on-surface">4. Security &amp; data isolation</h2>
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              Authentication is managed by Supabase Auth. All user-owned database tables enforce
              PostgreSQL Row Level Security (RLS) scoped to your verified user identity so other
              users cannot read or modify your records. Traffic is encrypted over HTTPS.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm text-on-surface">5. Data deletion &amp; your rights</h2>
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              You can permanently delete your account and associated CreditCompass data at any time
              from <strong>Settings → Delete account</strong>. Deletion removes your profile,
              tracked records, reminders, action plans, AI conversations, active session entries,
              and authentication identity.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm text-on-surface">6. Changes to this policy</h2>
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              We may update this Privacy Policy as CreditCompass evolves. Updates will be reflected
              on this page with a revised effective date.
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
