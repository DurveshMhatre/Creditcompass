'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SignOutButton } from '@/components/SignOutButton';

// Onboarding is intentionally NOT in the sidebar — it is an automatic post-auth flow.
const SIDEBAR_ITEMS = [
  { href: '/dashboard', label: 'Overview', icon: 'dashboard' },
  { href: '/scores', label: 'Credit Scores', icon: 'monitor_heart' },
  { href: '/report', label: 'Credit Report', icon: 'description' },
  { href: '/profile', label: 'Profile & Settings', icon: 'settings' },
];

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

  const navLinks = (
    <nav aria-label="Main navigation" className="p-md flex flex-col gap-xs">
      {SIDEBAR_ITEMS.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setDrawerOpen(false)}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-sm px-md py-sm rounded font-label text-label-lg transition-colors ${
              active
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-background hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {item.icon}
            </span>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-background text-on-background">
      {/* Desktop Left Sidebar (Stitch Exact — 08._overview_dashboard) */}
      <aside className="hidden lg:flex lg:flex-col lg:justify-between w-64 shrink-0 bg-surface border-r border-border min-h-screen sticky top-0 h-screen">
        <div>
          <div className="h-16 px-lg flex items-center gap-sm border-b border-border">
            <div className="w-8 h-8 rounded bg-primary text-on-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">trending_up</span>
            </div>
            <span className="font-headline text-headline-sm text-primary">CreditCompass</span>
          </div>
          {navLinks}
        </div>
        <div className="p-md border-t border-border flex flex-col gap-sm">
          <div className="text-body-sm text-on-surface-variant px-sm">
            India · INR (₹) · 300–900
          </div>
          <SignOutButton />
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-primary opacity-40" onClick={() => setDrawerOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-surface border-r border-border flex flex-col justify-between z-50 h-full">
            <div>
              <div className="h-16 px-md flex items-center justify-between border-b border-border">
                <div className="flex items-center gap-sm">
                  <div className="w-8 h-8 rounded bg-primary text-on-primary flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">trending_up</span>
                  </div>
                  <span className="font-headline text-headline-sm text-primary">CreditCompass</span>
                </div>
                <button
                  type="button"
                  aria-label="Close navigation"
                  onClick={() => setDrawerOpen(false)}
                  className="w-9 h-9 rounded flex items-center justify-center text-on-surface-variant hover:bg-background"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
                </button>
              </div>
              {navLinks}
            </div>
            <div className="p-md border-t border-border">
              <SignOutButton />
            </div>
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
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">menu</span>
            </button>
            <span className="font-label text-label-md text-on-surface truncate">{title}</span>
          </div>

          <Link
            href="/profile"
            className="inline-flex items-center gap-xs px-sm py-xs rounded-full border border-border bg-surface hover:bg-background font-label text-label-md text-on-surface"
          >
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">account_circle</span>
            <span className="hidden sm:inline">Profile</span>
          </Link>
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
