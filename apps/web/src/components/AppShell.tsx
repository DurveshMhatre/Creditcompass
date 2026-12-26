'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SignOutButton } from '@/components/SignOutButton';
import { BrandLockup, Icon } from '@/components/StitchUI';
import { QuickThemeToggle } from '@/components/ThemeToggle';
import { createWebApiClient } from '@/lib/api';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

// Onboarding is intentionally NOT in the sidebar — it is an automatic post-auth flow.
const SIDEBAR_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: 'space_dashboard' },
  { href: '/health', label: 'Credit Health', icon: 'monitor_heart' },
  { href: '/accounts', label: 'Credit Accounts', icon: 'credit_card' },
  { href: '/scores', label: 'Credit Scores', icon: 'trending_up' },
  { href: '/recommendations', label: 'Recommendations', icon: 'lightbulb' },
  { href: '/actions', label: 'Action Tracker', icon: 'checklist' },
  { href: '/reminders', label: 'Reminders', icon: 'calendar_month' },
  { href: '/report', label: 'Report Issue Tracker', icon: 'report' },
  { href: '/coach', label: 'AI Credit Coach', icon: 'auto_awesome' },
  { href: '/academy', label: 'Credit Academy', icon: 'school' },
  { href: '/notifications', label: 'Notifications', icon: 'notifications' },
];

const SECONDARY_ITEMS = [
  { href: '/security', label: 'Security & Privacy', icon: 'shield' },
  { href: '/settings', label: 'Settings', icon: 'settings' },
  { href: '/profile', label: 'Profile', icon: 'account_circle' },
  { href: '/help', label: 'Help Centre', icon: 'help' },
];

const PAGE_LABELS: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/health': 'Credit Health',
  '/accounts': 'Credit Accounts',
  '/scores': 'Credit Scores',
  '/recommendations': 'Recommendations',
  '/actions': 'Action Tracker',
  '/reminders': 'Reminders',
  '/notifications': 'Notifications',
  '/coach': 'AI Credit Coach',
  '/academy': 'Credit Academy',
  '/report': 'Report Issue Tracker',
  '/profile': 'Profile',
  '/settings': 'Settings',
  '/security': 'Security & Privacy',
  '/help': 'Help Centre',
};

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main navigation" className="p-md flex flex-col gap-1">
      {SIDEBAR_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-sm px-md py-sm min-h-[42px] rounded-full font-label text-label-lg transition-all duration-150 ${
              active
                ? 'bg-primary-container text-primary-deep shadow-sm'
                : 'text-on-surface-variant hover:bg-surface/70 hover:text-on-surface'
            }`}
          >
            <Icon name={item.icon} className={`text-[19px] ${active ? 'text-primary-deep' : ''}`} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function SecondaryLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <div className="p-md border-t border-border/70 flex flex-col gap-1">
      {SECONDARY_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-sm px-md py-sm min-h-[40px] rounded-full font-label text-label-md transition-colors ${
              active
                ? 'bg-primary-container text-primary-deep'
                : 'text-on-surface-variant hover:bg-surface/70 hover:text-on-surface'
            }`}
          >
            <Icon name={item.icon} className="text-[18px]" />
            <span>{item.label}</span>
          </Link>
        );
      })}
      <div className="pt-sm mt-xs border-t border-border/70">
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

  // Register this browser session automatically whenever a signed-in page loads.
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || typeof window === 'undefined') return;
    let active = true;
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token || !active) return;
        let deviceKey = window.localStorage.getItem('cc_web_device_session_key_v1');
        if (!deviceKey || deviceKey.length < 8) {
          deviceKey = `web-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
          window.localStorage.setItem('cc_web_device_session_key_v1', deviceKey);
        }
        const ua = navigator.userAgent || '';
        const browser = /Edg\//.test(ua)
          ? 'Microsoft Edge'
          : /Chrome\//.test(ua)
            ? 'Chrome'
            : /Firefox\//.test(ua)
              ? 'Firefox'
              : /Safari\//.test(ua)
                ? 'Safari'
                : 'Web browser';
        const platform = /Windows/i.test(ua)
          ? 'Windows'
          : /Mac OS X|Macintosh/i.test(ua)
            ? 'macOS'
            : /Android/i.test(ua)
              ? 'Android'
              : /Linux/i.test(ua)
                ? 'Linux'
                : 'Desktop';
        const client = createWebApiClient({ getAccessToken: () => token });
        await client.heartbeatSession({
          deviceKey,
          platform: 'web',
          deviceLabel: `${browser} · ${platform}`,
        });
      } catch {
        // Non-blocking: Security & Privacy page surfaces errors explicitly.
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  const sectionLabel =
    Object.entries(PAGE_LABELS).find(([href]) => isActive(pathname, href))?.[1] ?? 'Overview';

  return (
    <div className="min-h-screen flex text-on-background">
      {/* Desktop glass sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:justify-between w-64 shrink-0 glass-strong backdrop-blur-2xl border-y-0 border-l-0 rounded-none sticky top-0 h-screen overflow-y-auto">
        <div>
          <div className="h-[76px] px-lg flex items-center border-b border-border/60">
            <Link
              href="/dashboard"
              className="inline-flex items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
              aria-label="CreditCompass dashboard"
            >
              <BrandLockup size={36} tagline />
            </Link>
          </div>
          <NavLinks pathname={pathname} />
        </div>
        <SecondaryLinks pathname={pathname} />
      </aside>

      {/* Mobile glass drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <button
            type="button"
            aria-label="Close navigation overlay"
            className="fixed inset-0 bg-primary/40 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-[280px] max-w-[84vw] glass-strong backdrop-blur-2xl rounded-r-2xl flex flex-col justify-between z-50 h-full overflow-y-auto">
            <div>
              <div className="h-[72px] px-md flex items-center justify-between border-b border-border/60">
                <Link
                  href="/dashboard"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex items-center rounded-full"
                  aria-label="CreditCompass dashboard"
                >
                  <BrandLockup size={34} tagline />
                </Link>
                <button
                  type="button"
                  aria-label="Close navigation"
                  onClick={() => setDrawerOpen(false)}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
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

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 min-h-[76px] glass backdrop-blur-2xl border-x-0 border-t-0 rounded-none px-md lg:px-xl flex items-center justify-between gap-md">
          <div className="flex items-center gap-sm min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full glass text-on-surface"
            >
              <Icon name="menu" />
            </button>
            <div className="flex flex-col min-w-0">
              <span className="font-body text-[11px] uppercase tracking-[0.14em] text-on-surface-variant truncate">
                {sectionLabel}
              </span>
              <span className="font-headline text-title-md text-on-surface truncate">
                {title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-sm">
            <QuickThemeToggle />
            <Link
              href="/notifications"
              aria-label="Notifications"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full glass-strong text-on-surface hover:bg-surface/70 transition-colors"
            >
              <Icon name="notifications" className="text-[20px]" />
            </Link>
            <Link
              href="/profile"
              className="hidden sm:inline-flex items-center gap-xs pl-xs pr-md py-xs min-h-[40px] rounded-full glass-strong hover:bg-surface/70 font-label text-label-md text-on-surface transition-colors"
            >
              <span className="w-7 h-7 rounded-full bg-primary text-on-primary inline-flex items-center justify-center">
                <Icon name="person" className="text-[16px]" />
              </span>
              <span>Profile</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-md lg:px-xl lg:py-lg max-w-[1320px] w-full mx-auto flex flex-col gap-lg">
          {(title || subtitle) && (
            <div className="flex flex-col gap-xs">
              <h1 className="font-headline text-headline-lg text-primary">{title}</h1>
              {subtitle && <p className="font-body text-body-md text-on-surface-variant max-w-3xl">{subtitle}</p>}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
