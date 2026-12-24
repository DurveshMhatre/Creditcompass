import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { BrandMark, Icon, PageSection } from '@/components/StitchUI';

const FAQS = [
  {
    question: 'Is CreditCompass a credit bureau?',
    answer:
      'No. CreditCompass is an educational credit-health and habit-tracking platform. It does not issue official bureau scores or directly modify bureau records. Scores and reports you see are self-reported or clearly labelled illustrative samples.',
  },
  {
    question: 'Does CreditCompass guarantee a credit score increase?',
    answer:
      'No. CreditCompass helps you understand key credit factors such as payment consistency and utilisation so you can build stronger financial habits over time. Actual score outcomes vary by lender and bureau model.',
  },
  {
    question: 'How do I dispute an inaccuracy on my official credit report?',
    answer:
      'Use the Report Issue Tracker to log discrepancies you spot internally, then submit your dispute directly through the official credit bureau or lender with supporting statements.',
  },
  {
    question: 'Does my score stay private?',
    answer:
      'Your account data is stored under your own authenticated session and row-level security. CreditCompass never asks for your credit bureau login credentials or fetches bureau reports on your behalf.',
  },
];

const QUICK_LINKS = [
  { href: '/scores', icon: 'trending_up', label: 'Track a score' },
  { href: '/report', icon: 'description', label: 'Log a report issue' },
  { href: '/notifications', icon: 'notifications', label: 'Notification preferences' },
  { href: '/academy', icon: 'school', label: 'Credit Academy' },
];

const FAQ_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQS.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: { '@type': 'Answer', text: faq.answer },
  })),
};

export default function HelpPage() {
  return (
    <AppShell
      title="Help & Support"
      subtitle="Answers to common questions about CreditCompass and where to find support."
    >
      <script
        type="application/ld+json"
        // Static, trusted FAQ content only; no user input is interpolated.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSON_LD) }}
      />
      <div className="grid grid-cols-1 gap-lg lg:grid-cols-3">
        <PageSection
          className="lg:col-span-2"
          title="Frequently asked questions"
          subtitle="Clear answers about what CreditCompass does and does not do."
        >
          <div className="flex flex-col divide-y divide-border">
            {FAQS.map((faq) => (
              <details key={faq.question} className="group py-md first:pt-0 last:pb-0">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-sm font-label text-label-lg text-on-surface">
                  <span>{faq.question}</span>
                  <Icon name="expand_more" className="text-[20px] text-on-surface-variant group-open:rotate-180 transition-transform" />
                </summary>
                <p className="mt-sm font-body text-body-md text-on-surface-variant">{faq.answer}</p>
              </details>
            ))}
          </div>
        </PageSection>

        <div className="flex flex-col gap-lg">
          <PageSection title="Quick links" subtitle="Jump to the tool you need.">
            <div className="flex flex-col gap-sm">
              {QUICK_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center gap-sm rounded-md border border-border bg-surface px-md py-sm min-h-[44px] font-label text-label-lg text-on-surface hover:bg-background transition-colors"
                >
                  <Icon name={link.icon} className="text-[20px] text-primary" />
                  <span className="flex-1">{link.label}</span>
                  <Icon name="chevron_right" className="text-[18px] text-on-surface-variant" />
                </Link>
              ))}
            </div>
          </PageSection>

          <PageSection title="Contacting support" subtitle="Support messaging is not enabled in this build.">
            <p className="font-body text-body-sm text-on-surface-variant">
              This build does not include a live support inbox or ticketing integration, so there is no message form
              that could imply a reply is on its way. For account or product help, contact the CreditCompass team
              through the channel you used to receive this build.
            </p>
          </PageSection>

          <div className="flex items-start gap-sm rounded-lg border border-border bg-primary-container p-md">
            <BrandMark size={28} />
            <p className="font-body text-body-sm text-on-primary-container">
              CreditCompass is educational and is not a credit bureau, lender or financial adviser. Your data stays
              under your control.
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
