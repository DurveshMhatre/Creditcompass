import type { ReactNode } from 'react';
import Link from 'next/link';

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
    <div className="min-h-screen flex flex-col justify-between p-md lg:p-lg bg-background text-on-background">
      {/* Top Bar (Stitch Exact) */}
      <header className="max-w-[1200px] w-full mx-auto flex items-center justify-between py-sm">
        <Link href="/" className="flex items-center gap-sm rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary">
          <div className="w-8 h-8 rounded bg-primary text-on-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">trending_up</span>
          </div>
          <span className="font-headline text-headline-sm text-primary">CreditCompass</span>
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-xs font-label text-label-md text-on-surface-variant hover:text-on-surface transition-colors"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_back</span>
          <span>Back to home</span>
        </Link>
      </header>

      {/* Centered Auth Card */}
      <main className="flex-1 flex items-center justify-center py-md">
        <div className="w-full max-w-md bg-surface border border-border rounded-lg p-lg lg:p-xl flex flex-col gap-lg">
          <div className="flex flex-col gap-xs">
            <h1 className="font-headline text-headline-md text-primary">{title}</h1>
            <p className="font-body text-body-md text-on-surface-variant">{subtitle}</p>
          </div>

          {children}

          {footer && (
            <div className="pt-sm border-t border-border text-center font-body text-body-md text-on-surface-variant">
              {footer}
            </div>
          )}
        </div>
      </main>

      {/* Trust Footer */}
      <footer className="max-w-md w-full mx-auto text-center pt-md pb-sm">
        <p className="font-body text-body-sm text-on-surface-variant">
          Educational credit-improvement platform · Signing in never triggers a credit enquiry.
        </p>
      </footer>
    </div>
  );
}
