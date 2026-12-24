import type { ReactNode } from 'react';

/** Shared Stitch web presentation primitives. Keep logic-free so server and client pages can both use them. */

export const stitchCard = 'bg-surface border border-border rounded-lg';
export const stitchCardPadded = `${stitchCard} p-md lg:p-lg`;
export const stitchInput =
  'w-full rounded border border-border bg-surface px-sm py-2 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-secondary focus:outline-none focus:ring-1 focus:ring-secondary disabled:opacity-60';
export const stitchLabel = 'font-label text-label-md text-on-surface';
export const stitchBtnPrimary =
  'inline-flex items-center justify-center gap-xs px-md py-sm min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-150 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 disabled:opacity-60';
export const stitchBtnSecondary =
  'inline-flex items-center justify-center gap-xs px-md py-sm min-h-[44px] rounded bg-surface border border-border text-on-surface font-label text-label-lg transition-colors duration-150 hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 disabled:opacity-60';
export const stitchBtnDanger =
  'inline-flex items-center justify-center gap-xs px-md py-sm min-h-[44px] rounded bg-danger-container border border-danger/30 text-on-danger-container font-label text-label-lg transition-colors duration-150 hover:bg-danger-container/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 disabled:opacity-60';
export const stitchChipPrimary = 'inline-flex items-center gap-xs px-sm py-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-md';
export const stitchChipSuccess = 'inline-flex items-center gap-xs px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-md';
export const stitchChipWarning = 'inline-flex items-center gap-xs px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-md';
export const stitchChipDanger = 'inline-flex items-center gap-xs px-sm py-xs rounded-full bg-danger-container text-on-danger-container font-label text-label-md';
export const stitchAlertError = 'font-body text-body-sm text-on-danger-container bg-danger-container border border-danger/20 px-sm py-xs rounded';
export const stitchAlertSuccess = 'font-body text-body-sm text-on-success-container bg-success-container border border-success/20 px-sm py-xs rounded';
export const stitchAlertInfo = 'font-body text-body-sm text-on-primary-container bg-primary-container border border-primary/10 px-sm py-xs rounded';

export function BrandMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      src="/brand/creditcompass-mark.png"
      alt=""
      width={size}
      height={size}
      className={`shrink-0 object-contain ${className}`}
      aria-hidden="true"
    />
  );
}

export function BrandLockup({ size = 32, wordmarkClass = 'font-headline text-headline-sm text-primary' }: { size?: number; wordmarkClass?: string }) {
  return (
    <span className="inline-flex items-center gap-sm">
      <BrandMark size={size} />
      <span className={wordmarkClass}>CreditCompass</span>
    </span>
  );
}

export function Icon({ name, className = 'text-[20px]' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {name}
    </span>
  );
}

export function PageSection({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`${stitchCardPadded} flex flex-col gap-md ${className}`}>
      {(title || subtitle || action) && (
        <div className="flex flex-wrap items-start justify-between gap-sm">
          <div className="flex flex-col gap-xs min-w-0">
            {title && <h2 className="font-headline text-headline-sm text-primary">{title}</h2>}
            {subtitle && <p className="font-body text-body-sm text-on-surface-variant">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatePanel({
  icon,
  title,
  message,
  tone = 'neutral',
  action,
}: {
  icon: string;
  title: string;
  message?: string;
  tone?: 'neutral' | 'error' | 'success';
  action?: ReactNode;
}) {
  const toneClass =
    tone === 'error'
      ? 'bg-danger-container text-on-danger-container'
      : tone === 'success'
        ? 'bg-success-container text-on-success-container'
        : 'bg-primary-container text-on-primary-container';
  return (
    <div className={`${stitchCardPadded} flex flex-col items-center gap-sm text-center`}>
      <div className={`w-11 h-11 rounded-full flex items-center justify-center ${toneClass}`}>
        <Icon name={icon} className="text-[22px]" />
      </div>
      <h2 className="font-headline text-headline-sm text-on-surface">{title}</h2>
      {message && <p className="font-body text-body-md text-on-surface-variant max-w-prose">{message}</p>}
      {action}
    </div>
  );
}

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-surface-container ${className}`} aria-hidden="true" />;
}
