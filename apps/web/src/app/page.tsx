import Link from 'next/link';
import { createMoneyPaise, formatINR, SCORE_RANGE } from '@creditcompass/domain';

export default function LandingPage() {
  const sampleBalance = formatINR(createMoneyPaise(3840000n)); // ₹38,400
  const sampleLimit = formatINR(createMoneyPaise(12000000n)); // ₹1,20,000

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      {/* Public Navigation Header */}
      <header className="sticky top-0 z-30 bg-surface border-b border-border">
        <div className="max-w-[1200px] mx-auto px-md lg:px-lg h-16 flex items-center justify-between gap-md">
          <Link href="/" className="flex items-center gap-sm rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary">
            <div className="w-8 h-8 rounded bg-primary text-on-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">trending_up</span>
            </div>
            <span className="font-headline text-headline-sm text-primary">CreditCompass</span>
          </Link>

          <nav aria-label="Public navigation" className="hidden md:flex items-center gap-lg">
            <a href="#features" className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors">
              How It Works
            </a>
            <a href="#education" className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors">
              Credit Education
            </a>
            <a href="#trust" className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors">
              About
            </a>
          </nav>

          <div className="flex items-center gap-sm">
            <Link
              href="/sign-in"
              className="hidden sm:inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded font-label text-label-lg text-on-surface hover:bg-surface-container-low transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/sign-up"
              className="inline-flex items-center justify-center gap-sm px-md py-sm min-h-[40px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-surface border-b border-border py-2xl lg:py-3xl">
          <div className="max-w-[1200px] mx-auto px-md lg:px-lg grid grid-cols-1 lg:grid-cols-12 gap-xl items-center">
            <div className="lg:col-span-6 flex flex-col gap-lg">
              <div className="inline-flex items-center gap-xs self-start px-sm py-xs rounded-full bg-secondary-container text-on-secondary-container">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">verified_user</span>
                <span className="font-label text-label-md">Educational credit health platform · India ({SCORE_RANGE.min}–{SCORE_RANGE.max})</span>
              </div>

              <h1 className="font-headline text-display-lg-mobile lg:text-display-lg text-primary">
                Take control of your credit health.
              </h1>

              <p className="font-body text-body-lg text-on-surface-variant max-w-prose">
                Understand your credit profile, spot the habits shaping your utilisation and payment history, and
                follow clear, educational steps to build a healthier credit future in India.
              </p>

              <div className="flex flex-wrap items-center gap-md">
                <Link
                  href="/sign-up"
                  className="inline-flex items-center justify-center gap-sm px-lg py-sm min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2"
                >
                  <span>Get Started</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
                </Link>

                <a
                  href="#features"
                  className="inline-flex items-center justify-center gap-sm px-lg py-sm min-h-[44px] rounded bg-surface border border-border text-on-surface font-label text-label-lg hover:bg-surface-container-low transition-colors"
                >
                  Explore Features
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-lg pt-sm text-on-surface-variant">
                <div className="flex items-center gap-xs">
                  <span className="material-symbols-outlined text-[18px] text-secondary-text" aria-hidden="true">check_circle</span>
                  <span className="font-body text-body-sm">No hard credit pulls</span>
                </div>
                <div className="flex items-center gap-xs">
                  <span className="material-symbols-outlined text-[18px] text-secondary-text" aria-hidden="true">lock</span>
                  <span className="font-body text-body-sm">Private by design</span>
                </div>
                <div className="flex items-center gap-xs">
                  <span className="material-symbols-outlined text-[18px] text-secondary-text" aria-hidden="true">school</span>
                  <span className="font-body text-body-sm">Plain-language guidance</span>
                </div>
              </div>
            </div>

            {/* Product Dashboard Preview Card (Stitch Exact) */}
            <div className="lg:col-span-6">
              <div className="bg-background border border-border rounded-lg p-md lg:p-lg">
                <div className="flex items-center justify-between gap-sm mb-md">
                  <span className="font-label text-label-md text-on-surface">CreditCompass Preview</span>
                  <span className="font-label text-label-md bg-primary-container text-on-primary-container px-sm py-xs rounded-full">
                    Illustrative sample data
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-md mb-md">
                  <div className="bg-surface border border-border rounded-md p-md flex flex-col gap-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-md text-on-surface-variant">Illustrative Score</span>
                      <span className="font-label text-label-md bg-success-container text-on-success-container px-sm py-xs rounded-full">
                        Sample
                      </span>
                    </div>
                    <div className="flex items-baseline gap-sm">
                      <span className="font-headline text-headline-lg text-primary tabular-nums">742</span>
                      <span className="font-label text-label-md text-secondary-text tabular-nums">
                        +14 pts*
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-on-surface-variant">
                      *Illustrative change, not guaranteed
                    </span>
                  </div>

                  <div className="bg-surface border border-border rounded-md p-md flex flex-col justify-between gap-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-md text-on-surface-variant">Credit Utilisation</span>
                      <span className="font-label text-label-md bg-warning-container text-on-warning-container px-sm py-xs rounded-full">
                        Target &lt;30%
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between">
                      <span className="font-headline text-headline-md text-on-surface tabular-nums">32%</span>
                      <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                        {sampleBalance} / {sampleLimit}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-container-low overflow-hidden">
                      <div className="h-full bg-warning rounded-full" style={{ width: '32%' }} />
                    </div>
                  </div>
                </div>

                {/* Mini Trend Chart Card */}
                <div className="bg-surface border border-border rounded-md p-md">
                  <div className="flex items-center justify-between mb-sm">
                    <span className="font-label text-label-md text-on-surface">6-Month Score Trend (Illustrative)</span>
                    <span className="font-body text-body-sm text-on-surface-variant tabular-nums">Scale {SCORE_RANGE.min}–{SCORE_RANGE.max}</span>
                  </div>
                  <svg viewBox="0 0 420 100" className="w-full h-24 overflow-visible" role="img" aria-label="Illustrative 6-month credit score trend rising from 710 to 742">
                    <line x1="0" y1="20" x2="420" y2="20" stroke="#E5EAF0" strokeDasharray="4 4" />
                    <line x1="0" y1="55" x2="420" y2="55" stroke="#E5EAF0" strokeDasharray="4 4" />
                    <line x1="0" y1="90" x2="420" y2="90" stroke="#E5EAF0" />
                    <path d="M 10 78 L 90 70 L 170 62 L 250 56 L 330 42 L 410 22 L 410 90 L 10 90 Z" fill="#DDF5EF" opacity="0.65" />
                    <polyline fill="none" stroke="#16A6A1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points="10,78 90,70 170,62 250,56 330,42 410,22" />
                    <circle cx="410" cy="22" r="4.5" fill="#142B4A" stroke="#FFFFFF" strokeWidth="2" />
                  </svg>
                  <div className="flex items-center justify-between text-on-surface-variant font-label text-label-md pt-xs tabular-nums">
                    <span>Jul: 710</span>
                    <span>Aug: 715</span>
                    <span>Sep: 721</span>
                    <span>Oct: 724</span>
                    <span>Nov: 728</span>
                    <span className="text-primary font-semibold">Dec: 742</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How CreditCompass Works */}
        <section id="how-it-works" className="py-2xl lg:py-3xl">
          <div className="max-w-[1200px] mx-auto px-md lg:px-lg">
            <div className="max-w-2xl mb-xl">
              <h2 className="font-headline text-headline-lg text-primary mb-sm">How CreditCompass works</h2>
              <p className="font-body text-body-lg text-on-surface-variant">
                A structured, three-step approach to understanding what influences your credit health without guesswork.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-lg">
              <article className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-md">
                <div className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">analytics</span>
                </div>
                <h3 className="font-headline text-headline-sm text-on-surface">1. Understand your profile</h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  Track your self-reported score ({SCORE_RANGE.min}–{SCORE_RANGE.max}) alongside key credit habits—utilisation,
                  payment history, and account age—explained clearly.
                </p>
              </article>

              <article className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-md">
                <div className="w-10 h-10 rounded-md bg-secondary-container text-on-secondary-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">lightbulb</span>
                </div>
                <h3 className="font-headline text-headline-sm text-on-surface">2. Spot habit opportunities</h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  Organise your goals and log any suspected report discrepancies in one private workspace.
                </p>
              </article>

              <article className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-md">
                <div className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">checklist</span>
                </div>
                <h3 className="font-headline text-headline-sm text-on-surface">3. Follow your action plan</h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  Track progress over time with source-labelled entries and Indian Rupee (₹) benchmarks.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Features Overview */}
        <section id="features" className="bg-surface border-y border-border py-2xl lg:py-3xl">
          <div className="max-w-[1200px] mx-auto px-md lg:px-lg">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-md mb-xl">
              <div className="max-w-2xl">
                <h2 className="font-headline text-headline-lg text-primary mb-sm">Built for clarity at every step</h2>
                <p className="font-body text-body-lg text-on-surface-variant">
                  Every tool works together so you can monitor scores, learn credit fundamentals, and track issues calmly.
                </p>
              </div>
              <Link href="/sign-up" className="inline-flex items-center gap-xs font-label text-label-lg text-secondary-text hover:underline">
                <span>Create free account</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg">
              {[
                { icon: 'speed', title: 'Credit health dashboard', desc: 'Track score trends and monthly progress in one calm view.' },
                { icon: 'pie_chart', title: 'Credit utilisation insights', desc: 'Understand revolving usage and how statement dates affect ratios.' },
                { icon: 'calendar_month', title: 'Payment reminders', desc: 'Stay ahead of due dates for credit cards and loans.' },
                { icon: 'fact_check', title: 'Action tracker', desc: 'Turn recommendations into clear, trackable checklists.' },
                { icon: 'description', title: 'Report issue tracking', desc: 'Log potential report discrepancies and supporting notes privately.' },
                { icon: 'school', title: 'Credit Academy', desc: 'Plain-language guides built for Indian credit concepts.' },
              ].map((item) => (
                <article key={item.title} className="bg-background border border-border rounded-lg p-lg flex flex-col gap-sm">
                  <span className="material-symbols-outlined text-[24px] text-secondary-text" aria-hidden="true">{item.icon}</span>
                  <h3 className="font-title text-title-md text-on-surface">{item.title}</h3>
                  <p className="font-body text-body-md text-on-surface-variant">{item.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Educational Preview */}
        <section id="education" className="py-2xl lg:py-3xl">
          <div className="max-w-[1200px] mx-auto px-md lg:px-lg">
            <div className="max-w-2xl mb-xl">
              <h2 className="font-headline text-headline-lg text-primary mb-sm">Learn at your own pace</h2>
              <p className="font-body text-body-lg text-on-surface-variant">
                Practical guides written for first-time cardholders and young professionals building long-term credit habits.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-lg">
              {[
                { tag: 'Credit Utilisation · 4 min', title: 'Why the 30% utilisation guideline matters', desc: 'How revolving balances are measured on your statement date and practical ways to keep ratios low.', accent: true },
                { tag: 'Payment History · 5 min', title: 'Building a 100% on-time payment streak', desc: 'Set up autopay buffers and reminders so a busy month never disrupts your record.', accent: false },
                { tag: 'Credit Reports · 6 min', title: 'How to spot and document report errors', desc: 'A step-by-step checklist for reviewing official bureau reports and preparing dispute notes.', accent: false },
              ].map((guide) => (
                <article key={guide.title} className="bg-surface border border-border rounded-lg p-lg flex flex-col justify-between gap-md">
                  <div className="flex flex-col gap-sm">
                    <span className={`self-start font-label text-label-md px-sm py-xs rounded-full ${guide.accent ? 'bg-secondary-container text-on-secondary-container' : 'bg-primary-container text-on-primary-container'}`}>
                      {guide.tag}
                    </span>
                    <h3 className="font-title text-title-md text-on-surface">{guide.title}</h3>
                    <p className="font-body text-body-md text-on-surface-variant">{guide.desc}</p>
                  </div>
                  <Link href="/sign-up" className="font-label text-label-lg text-secondary-text hover:underline inline-flex items-center gap-xs">
                    <span>Get started to explore</span>
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Trust & FAQ */}
        <section id="trust" className="bg-surface border-t border-border py-2xl lg:py-3xl">
          <div className="max-w-[1200px] mx-auto px-md lg:px-lg grid grid-cols-1 lg:grid-cols-12 gap-xl">
            <div className="lg:col-span-5 flex flex-col gap-md">
              <div className="inline-flex items-center gap-xs self-start px-sm py-xs rounded-full bg-primary-container text-on-primary-container">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">shield</span>
                <span className="font-label text-label-md">Trust &amp; Transparency</span>
              </div>
              <h2 className="font-headline text-headline-lg text-primary">Clear boundaries, zero hidden promises.</h2>
              <p className="font-body text-body-md text-on-surface-variant">
                CreditCompass is an educational credit-health platform. We are not a credit bureau, we never guarantee
                specific score increases, and we never sell your personal financial data.
              </p>
              <div className="bg-background border border-border rounded-lg p-md flex items-start gap-sm">
                <span className="material-symbols-outlined text-[20px] text-secondary-text shrink-0" aria-hidden="true">info</span>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Figures shown in the preview above are illustrative sample data only — never official bureau records.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col gap-md">
              <h3 className="font-headline text-headline-md text-on-surface">Frequently asked questions</h3>
              <div className="divide-y divide-border border border-border rounded-lg bg-background">
                <details className="p-md" open>
                  <summary className="flex items-center justify-between cursor-pointer list-none font-title text-title-md text-on-surface">
                    <span>Does using CreditCompass affect my credit score?</span>
                    <span className="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">expand_more</span>
                  </summary>
                  <p className="mt-sm font-body text-body-md text-on-surface-variant">
                    No. Tracking self-reported scores, learning fundamentals, and logging report notes on CreditCompass never triggers a hard credit enquiry.
                  </p>
                </details>
                <details className="p-md">
                  <summary className="flex items-center justify-between cursor-pointer list-none font-title text-title-md text-on-surface">
                    <span>Can CreditCompass change my credit bureau record?</span>
                    <span className="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">expand_more</span>
                  </summary>
                  <p className="mt-sm font-body text-body-md text-on-surface-variant">
                    No. CreditCompass helps you track potential discrepancies privately so you can file formal disputes directly with the relevant bureau or lender.
                  </p>
                </details>
                <details className="p-md">
                  <summary className="flex items-center justify-between cursor-pointer list-none font-title text-title-md text-on-surface">
                    <span>Who is CreditCompass designed for?</span>
                    <span className="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">expand_more</span>
                  </summary>
                  <p className="mt-sm font-body text-body-md text-on-surface-variant">
                    Indian consumers, young professionals, and first-time cardholders building long-term, healthy credit habits.
                  </p>
                </details>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-primary text-on-primary py-xl">
        <div className="max-w-[1200px] mx-auto px-md lg:px-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-lg">
          <div className="flex flex-col gap-xs">
            <div className="flex items-center gap-sm">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">trending_up</span>
              <span className="font-headline text-headline-sm">CreditCompass</span>
            </div>
            <p className="font-body text-body-sm opacity-80">
              Understand your credit. Navigate towards better credit health.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-lg font-label text-label-md opacity-90">
            <a href="#features" className="hover:underline">Features</a>
            <a href="#how-it-works" className="hover:underline">How It Works</a>
            <a href="#education" className="hover:underline">Credit Academy</a>
            <a href="#trust" className="hover:underline">Privacy &amp; Security</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
