import Link from 'next/link';
import { BrandLockup } from '@/components/StitchUI';

export const metadata = {
  title: 'Terms of Service — CreditCompass',
  description: 'Terms and conditions for using CreditCompass.',
};

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <header className="max-w-3xl mx-auto px-6 py-6 flex items-center justify-between gap-4">
        <Link href="/" className="inline-flex items-center" aria-label="CreditCompass home">
          <BrandLockup size={32} />
        </Link>
        <div className="flex items-center gap-4 text-label-md font-label">
          <Link href="/privacy" className="text-on-surface-variant hover:text-on-surface">
            Privacy
          </Link>
          <Link href="/sign-in" className="text-primary hover:underline">
            Sign in
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 pb-16">
        <article className="glass rounded-2xl border border-border p-6 sm:p-10 space-y-6">
          <div className="space-y-2 border-b border-border/70 pb-5">
            <h1 className="font-headline text-headline-lg text-on-surface">Terms of Service</h1>
            <p className="font-body text-body-sm text-on-surface-variant">
              Effective date: 26 December 2026 · CreditCompass (India)
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm text-on-surface">1. Educational purpose only</h2>
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              CreditCompass provides credit education, self-assessment tools, and optional personal
              tracking. CreditCompass is <strong>not</strong> a credit bureau, lender, financial
              advisor, or legal service. Nothing on the platform constitutes official credit bureau
              data, guaranteed score improvement, or personalised financial advice.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm text-on-surface">2. User-provided &amp; illustrative data</h2>
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              Scores, balances, limits, and simulations shown in CreditCompass are explicitly
              labelled as user-provided, calculated, or illustrative. You are responsible for the
              accuracy of information you choose to enter.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm text-on-surface">3. Account responsibility</h2>
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              You are responsible for maintaining the confidentiality of your account credentials
              and authenticator-app codes. Never enter bank passwords, full card numbers, CVVs, or
              OTPs into CreditCompass or the AI Credit Coach.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm text-on-surface">4. Acceptable use</h2>
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              You agree not to misuse the service, attempt unauthorized access to other users&apos;
              data, interfere with platform security, or use the service for unlawful purposes.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm text-on-surface">5. Service availability &amp; account deletion</h2>
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              We aim to keep CreditCompass reliable, though availability may change as features
              evolve. You may stop using the service and permanently delete your account at any time
              from <strong>Settings → Delete account</strong>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-headline-sm text-on-surface">6. Limitation of liability</h2>
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              CreditCompass is provided &quot;as is&quot; for informational and educational use. We
              are not liable for financial decisions, loan outcomes, or credit score changes made
              based on educational content, simulations, or user-entered tracking.
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
