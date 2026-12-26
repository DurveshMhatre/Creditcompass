import type { ReactNode } from 'react';
import Link from 'next/link';
import { BrandLockup, Icon } from '@/components/StitchUI';

const AUTH_HIGHLIGHTS = [
  { icon: 'track_changes', label: 'Understand the habits shaping your credit health' },
  { icon: 'tune', label: 'Simulate score moves before you act' },
  { icon: 'auto_awesome', label: 'Follow a personalised, educational action plan' },
];

/** Ocean Glass auth frame: deep-blue brand panel + frosted auth card. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-screen grid lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] text-on-background relative overflow-hidden">
      <div className="pointer-events-none absolute -top-24 right-[-6rem] w-[26rem] h-[26rem] rounded-full bg-clear-blue/25 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute bottom-[-8rem] left-[-6rem] w-[24rem] h-[24rem] rounded-full bg-ocean-blue/20 blur-3xl" aria-hidden="true" />
      {/* Brand panel */}
      <aside className="ocean-hero relative hidden lg:flex flex-col justify-between p-xl lg:p-2xl overflow-hidden">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-sky/30 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-28 -left-16 w-96 h-96 rounded-full bg-primary/50 blur-3xl" aria-hidden="true" />
        <Link href="/" className="relative inline-flex items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70" aria-label="CreditCompass home">
          <BrandLockup size={40} light wordmarkClass="font-headline text-headline-sm" tagline />
        </Link>

        <div className="relative max-w-lg flex flex-col gap-lg py-2xl">
          <span className="ocean-pill self-start px-md py-xs font-label text-label-md">
            <Icon name="shield" className="text-[16px]" />
            Educational credit health platform
          </span>
          <h2 className="font-headline text-[44px] leading-[52px] font-bold tracking-[-0.6px] text-white">
            Navigate better credit, clearly.
          </h2>
          <p className="font-body text-body-lg text-white/80 max-w-md">
            Track your self-reported credit profile, understand the factors that shape it, and follow calm,
            educational steps towards healthier habits.
          </p>
          <ul className="flex flex-col gap-sm pt-sm">
            {AUTH_HIGHLIGHTS.map((item) => (
              <li
                key={item.label}
                className="flex items-center gap-sm rounded-full border border-white/20 bg-white/10 px-md py-sm font-body text-body-md text-white/90 backdrop-blur-md"
              >
                <Icon name={item.icon} className="text-[19px] text-white" />
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative font-body text-body-sm text-white/60">
          Private by design · No hard credit pulls · Not a credit bureau
        </p>
      </aside>

      {/* Form side */}
      <div className="relative flex flex-col justify-between p-md sm:p-lg lg:p-xl min-h-screen">
        <header className="w-full max-w-[520px] mx-auto flex items-center justify-between py-sm">
          <Link
            href="/"
            className="lg:hidden inline-flex items-center gap-sm rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
            aria-label="CreditCompass home"
          >
            <BrandLockup size={34} tagline />
          </Link>
          <Link
            href="/"
            className="ml-auto inline-flex items-center gap-xs rounded-full glass-strong backdrop-blur-2xl px-md py-xs min-h-[36px] font-label text-label-md text-on-surface-variant hover:text-on-surface transition-colors"
          >
            <Icon name="arrow_back" className="text-[16px]" />
            <span>Back to home</span>
          </Link>
        </header>

        <main className="flex-1 flex items-center justify-center py-lg">
          <div className="w-full max-w-[520px] flex flex-col gap-lg">
            <div className="flex flex-col gap-xs px-xs">
              <h1 className="font-headline text-[32px] leading-[40px] tracking-[-0.4px] text-primary">{title}</h1>
              <p className="font-body text-body-md text-on-surface-variant">{subtitle}</p>
            </div>

            <div className="glass-strong backdrop-blur-2xl rounded-2xl p-lg sm:p-xl flex flex-col gap-md">{children}</div>

            {footer && (
              <div className="text-center font-body text-body-md text-on-surface-variant">{footer}</div>
            )}
          </div>
        </main>

        <footer className="w-full max-w-[520px] mx-auto text-center pt-md pb-sm">
          <p className="font-body text-body-sm text-on-surface-variant">
            Educational credit-improvement platform · Signing in never triggers a credit enquiry.
          </p>
        </footer>
      </div>
    </div>
  );
}
