import Link from 'next/link';
import { redirect } from 'next/navigation';
import { INDIA_DEFAULTS, SCORE_RANGE } from '@creditcompass/domain';
import { ApiStatusCard } from '@/components/ApiStatusCard';
import { AppShell } from '@/components/AppShell';
import { getSupabaseServerClient } from '@/lib/supabase/server';

const CARDS = [
  {
    href: '/health',
    icon: 'monitor_heart',
    title: 'Credit Health',
    desc: 'Mode 2 habit self-assessment & transparent factor breakdown (no fake score).',
  },
  {
    href: '/recommendations',
    icon: 'lightbulb',
    title: 'Recommendations',
    desc: 'Deterministic, explainable next steps backed by your habits & tracked accounts.',
  },
  {
    href: '/actions',
    icon: 'checklist',
    title: 'Action Tracker',
    desc: 'Convert guidance into trackable credit-building habits with status history.',
  },
  {
    href: '/reminders',
    icon: 'calendar_month',
    title: 'Reminders & Alerts',
    desc: 'Persistent due-date reminders with idempotent in-app notifications.',
  },
  {
    href: '/notifications',
    icon: 'notifications',
    title: 'Notifications',
    desc: 'In-app alerts from your reminders with channel preferences and safe links.',
  },
  {
    href: '/academy',
    icon: 'school',
    title: 'Credit Academy',
    desc: 'Public India-first credit education served from PostgreSQL CMS.',
  },
  {
    href: '/coach',
    icon: 'smart_toy',
    title: 'AI Credit Coach',
    desc: 'Hybrid educational & consent-based personalised assistant with plans.',
  },
  {
    href: '/accounts',
    icon: 'credit_card',
    title: 'Credit Accounts',
    desc: 'Optionally track cards and instalment loans with integer INR utilisation.',
  },
  {
    href: '/scores',
    icon: 'trending_up',
    title: 'Credit Score Tracker',
    desc: `Log and track your scores on the ${SCORE_RANGE.min}–${SCORE_RANGE.max} scale with clear source badges.`,
  },
  {
    href: '/report',
    icon: 'description',
    title: 'Credit Report & Issues',
    desc: 'View the illustrative sample report or log discrepancies internally.',
  },
  {
    href: '/profile',
    icon: 'account_circle',
    title: 'Profile & Settings',
    desc: `Manage display name and +91 mobile (${INDIA_DEFAULTS.country} · ${INDIA_DEFAULTS.currency}).`,
  },
];

export default async function DashboardPage() {
  const supabase = await getSupabaseServerClient();
  let email: string | null = null;

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      redirect('/sign-in');
    }
    email = user.email ?? null;
  }

  return (
    <AppShell
      title="Overview"
      subtitle={email ? `Signed in as ${email}` : 'Add Supabase public keys to apps/web/.env.local'}
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-lg">
        {CARDS.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-sm hover:border-secondary transition-colors"
          >
            <div className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                {card.icon}
              </span>
            </div>
            <h2 className="font-title text-title-md text-on-surface">{card.title}</h2>
            <p className="font-body text-body-md text-on-surface-variant flex-1">{card.desc}</p>
            <span className="font-label text-label-md text-secondary-text inline-flex items-center gap-xs">
              <span>Open</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
            </span>
          </Link>
        ))}
      </div>

      <ApiStatusCard />
    </AppShell>
  );
}
