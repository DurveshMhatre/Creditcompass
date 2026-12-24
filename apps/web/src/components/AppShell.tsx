'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SignOutButton } from '@/components/SignOutButton';
import { BrandLockup, Icon } from '@/components/StitchUI';

// Onboarding is intentionally NOT in the sidebar — it is an automatic post-auth flow.
const SIDEBAR_ITEMS = [
  { href: '/dashboard', label: 'Overview', icon: 'dashboard' },
  { href: '/health', label: 'Credit Health', icon: 'monitor_heart' },
  { href: '/accounts', label: 'Credit Accounts', icon: 'credit_card' },
  { href: '/recommendations', label: 'Recommendations', icon: 'lightbulb' },
  { href: '/actions', label: 'Action Tracker', icon: 'checklist' },
  { href: '/report', label: 'Credit Report', icon: 'description' },
  { href: '/reminders', label: 'Reminders', icon: 'calendar_month' },
  { href: '/scores', label: 'Credit Scores', icon: 'trending_up' },
  { href: '/academy', label: 'Credit Academy', icon: 'school' },
  { href: '/coach', label: 'AI Credit Coach', icon: 'smart_toy' },
  { href: '/notifications', label: 'Notifications', icon: 'notifications' },
];

const SECONDARY_ITEMS = [
  { href: '/help', label: 'Help Centre', icon: 'help' },
  { href: '/settings', label: 'Settings', icon: 'settings' },
  { href: '/profile', label: 'Profile', icon: 'account_circle' },
];

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main navigation" className="p-md flex flex-col gap-xs">
      {SIDEBAR_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-sm px-md py-sm min-h-[40px] rounded font-label text-label-lg transition-colors duration-state-change ${
              active
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-background hover:text-on-surface'
            }`}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function SecondaryLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <div className="p-md border-t border-border flex flex-col gap-xs">
      {SECONDARY_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-sm px-md py-sm min-h-[40px] rounded font-label text-label-lg transition-colors duration-state-change ${
              active
                ? 'bg-primary-container text-on-primary-container'
                : 'text-on-surface-variant hover:bg-background hover:text-on-surface'
            }`}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </Link>
        );
      })}
      <div className="pt-sm mt-xs border-t border-border">
        <SignOutButton />
      </div>
    </div>
  );
}

export function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-background text-on-background">
      {/* Desktop Left Sidebar (Stitch reference 08._overview_dashboard) */}
      <aside className="hidden lg:flex lg:flex-col lg:justify-between w-64 shrink-0 bg-surface border-r border-border min-h-screen sticky top-0 h-screen overflow-y-auto">
        <div>
          <div className="h-16 px-lg flex items-center border-b border-border">
            <Link
              href="/dashboard"
              className="inline-flex items-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
              aria-label="CreditCompass overview"
            >
              <BrandLockup size={32} />
            </Link>
          </div>
          <NavLinks pathname={pathname} />
        </div>
        <SecondaryLinks pathname={pathname} />
      </aside>

      {/* Mobile Sidebar Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-primary opacity-40" onClick={() => setDrawerOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-surface border-r border-border flex flex-col justify-between z-50 h-full overflow-y-auto">
            <div>
              <div className="h-16 px-md flex items-center justify-between border-b border-border">
                <Link
                  href="/dashboard"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex items-center rounded"
                  aria-label="CreditCompass overview"
                >
                  <BrandLockup size={30} />
                </Link>
                <button
                  type="button"
                  aria-label="Close navigation"
                  onClick={() => setDrawerOpen(false)}
                  className="w-10 h-10 rounded flex items-center justify-center text-on-surface-variant hover:bg-background"
                >
                  <Icon name="close" />
                </button>
              </div>
              <NavLinks pathname={pathname} onNavigate={() => setDrawerOpen(false)} />
            </div>
            <SecondaryLinks pathname={pathname} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-surface border-b border-border px-md lg:px-xl flex items-center justify-between gap-md">
          <div className="flex items-center gap-sm min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded border border-border bg-surface text-on-surface"
            >
              <Icon name="menu" />
            </button>
            <span className="font-label text-label-md text-on-surface-variant truncate">Overview</span>
            <Icon name="chevron_right" className="text-[16px] text-on-surface-variant" />
            <span className="font-label text-label-md text-on-surface truncate">{title}</span>
          </div>

          <div className="flex items-center gap-sm">
            <Link
              href="/notifications"
              aria-label="Notifications"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-border bg-surface text-on-surface hover:bg-background transition-colors"
            >
              <Icon name="notifications" className="text-[20px]" />
            </Link>
            <Link
              href="/profile"
              className="inline-flex items-center gap-xs px-sm py-xs min-h-[40px] rounded-full border border-border bg-surface hover:bg-background font-label text-label-md text-on-surface"
            >
              <Icon name="account_circle" className="text-[18px] text-primary" />
              <span className="hidden sm:inline">Profile</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-md lg:p-xl max-w-[1280px] w-full mx-auto flex flex-col gap-lg">
          <div>
            <h1 className="font-headline text-headline-lg text-primary">{title}</h1>
            {subtitle && <p className="font-body text-body-md text-on-surface-variant mt-xs">{subtitle}</p>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
