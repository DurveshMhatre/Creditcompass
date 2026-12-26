import type { ReactNode } from 'react';

/** Shared Ocean Glass web presentation primitives. Logic-free so server and client pages can both use them. */

export const stitchCard = 'glass rounded-xl';
export const stitchCardPadded = `${stitchCard} p-md lg:p-lg`;
export const stitchInput =
  'w-full rounded-xl glass-soft border border-border px-md py-sm min-h-[44px] text-body-md text-on-surface placeholder:text-on-surface-variant/70 shadow-sm focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/25 disabled:opacity-60';
export const stitchLabel = 'font-label text-label-md text-on-surface';
export const stitchBtnPrimary =
  'inline-flex items-center justify-center gap-xs px-lg py-sm min-h-[44px] rounded-full bg-primary-deep text-white font-label text-label-lg shadow-glass transition-all duration-150 hover:-translate-y-px hover:shadow-floating hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-60';
export const stitchBtnSecondary =
  'inline-flex items-center justify-center gap-xs px-lg py-sm min-h-[44px] rounded-full glass-soft text-on-surface font-label text-label-lg transition-colors duration-150 hover:bg-surface/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60';
export const stitchBtnDanger =
  'inline-flex items-center justify-center gap-xs px-md py-sm min-h-[44px] rounded-full bg-danger-container border border-danger/30 text-on-danger-container font-label text-label-lg transition-colors duration-150 hover:bg-danger-container/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60';
export const stitchChipPrimary = 'inline-flex items-center gap-xs px-sm py-xs rounded-full bg-primary-container text-primary-deep font-label text-label-md';
export const stitchChipSuccess = 'inline-flex items-center gap-xs px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-md';
export const stitchChipWarning = 'inline-flex items-center gap-xs px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-md';
export const stitchChipDanger = 'inline-flex items-center gap-xs px-sm py-xs rounded-full bg-danger-container text-on-danger-container font-label text-label-md';
export const stitchAlertError = 'font-body text-body-sm text-on-danger-container bg-danger-container border border-danger/20 px-md py-sm rounded-xl';
export const stitchAlertSuccess = 'font-body text-body-sm text-on-success-container bg-success-container border border-success/20 px-md py-sm rounded-xl';
export const stitchAlertInfo = 'font-body text-body-sm text-on-primary-container bg-primary-container border border-primary/10 px-md py-sm rounded-xl';

export const ANDROID_APK_URL =
  process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim() || '/downloads/creditcompass-android.apk';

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

export function BrandLockup({
  size = 32,
  wordmarkClass = 'font-headline text-headline-sm text-primary',
  tagline = false,
  light = false,
}: {
  size?: number;
  wordmarkClass?: string;
  tagline?: boolean;
  light?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-sm">
      <span
        className={`inline-flex items-center justify-center rounded-full shrink-0 ${
          light ? 'bg-white/95 p-1 shadow-glass' : 'glass p-1 shadow-sm'
        }`}
      >
        <BrandMark size={size - 8} />
      </span>
      <span className="flex flex-col leading-tight">
        <span className={`${wordmarkClass} ${light ? 'text-white' : ''}`}>CreditCompass</span>
        {tagline ? (
          <span className={`font-body text-[11px] tracking-wide ${light ? 'text-white/75' : 'text-on-surface-variant'}`}>
            Credit Intelligence
          </span>
        ) : null}
      </span>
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

/** Signature deep-blue glass panel for hero figures and security status. */
export function OceanPanel({
  children,
  className = '',
  as: Tag = 'section',
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article';
}) {
  return <Tag className={`ocean-hero relative overflow-hidden rounded-xl p-md lg:p-lg ${className}`}>{children}</Tag>;
}

export function PageSection({
  title,
  subtitle,
  action,
  children,
  className = '',
  icon,
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  icon?: string;
}) {
  return (
    <section className={`${stitchCardPadded} flex flex-col gap-md ${className}`}>
      {(title || subtitle || action) && (
        <div className="flex flex-wrap items-start justify-between gap-sm">
          <div className="flex items-start gap-sm min-w-0">
            {icon ? (
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-primary-container text-primary-deep shrink-0">
                <Icon name={icon} className="text-[20px]" />
              </span>
            ) : null}
            <div className="flex flex-col gap-xs min-w-0">
              {title && <h2 className="font-headline text-headline-sm text-on-surface">{title}</h2>}
              {subtitle && <p className="font-body text-body-sm text-on-surface-variant">{subtitle}</p>}
            </div>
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
        : 'bg-primary-container text-primary-deep';
  return (
    <div className={`${stitchCardPadded} flex flex-col items-center gap-sm text-center`}>
      <div className={`w-12 h-12 rounded-full flex items-center justify-center ${toneClass}`}>
        <Icon name={icon} className="text-[24px]" />
      </div>
      <h2 className="font-headline text-headline-sm text-on-surface">{title}</h2>
      {message && <p className="font-body text-body-md text-on-surface-variant max-w-prose">{message}</p>}
      {action}
    </div>
  );
}

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-surface-container/80 ${className}`} aria-hidden="true" />;
}

export function GlassBadge({
  icon,
  children,
  className = '',
}: {
  icon?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-xs rounded-full glass-soft px-sm py-xs font-label text-label-md text-on-surface-variant ${className}`}
    >
      {icon ? <Icon name={icon} className="text-[15px]" /> : null}
      {children}
    </span>
  );
}

/** Public Android APK download card. Uses NEXT_PUBLIC_ANDROID_APK_URL or a file in /public/downloads. */
export function ApkDownloadCard({
  href = ANDROID_APK_URL,
  compact = false,
  className = '',
}: {
  href?: string;
  compact?: boolean;
  className?: string;
}) {
  if (compact) {
    return (
      <a
        href={href}
        download
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-xs px-md py-xs min-h-[40px] rounded-full glass-soft text-on-surface font-label text-label-md hover:bg-surface/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
      >
        <Icon name="android" className="text-[18px]" />
        <span>Download Android APK</span>
        <Icon name="download" className="text-[16px]" />
      </a>
    );
  }

  return (
    <div className={`glass rounded-2xl p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md ${className}`}>
      <div className="flex items-start gap-md min-w-0">
        <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary-container text-primary-deep shrink-0">
          <Icon name="android" className="text-[26px]" />
        </span>
        <div className="flex flex-col gap-xs min-w-0">
          <h3 className="font-headline text-headline-sm text-on-surface">Get CreditCompass for Android</h3>
          <p className="font-body text-body-sm text-on-surface-variant max-w-xl">
            Download the Android APK directly from this page. Includes offline-friendly navigation, fingerprint app lock,
            and authenticator-app two-factor authentication.
          </p>
          <div className="flex flex-wrap items-center gap-sm pt-xs font-label text-label-md text-on-surface-variant">
            <span className="inline-flex items-center gap-xs">
              <Icon name="verified_user" className="text-[16px]" />
              Signed release build
            </span>
            <span className="inline-flex items-center gap-xs">
              <Icon name="fingerprint" className="text-[16px]" />
              Fingerprint lock
            </span>
          </div>
        </div>
      </div>
      <a
        href={href}
        download
        rel="noopener noreferrer"
        className="shrink-0 inline-flex items-center justify-center gap-sm px-lg py-sm min-h-[48px] rounded-full bg-primary-deep text-white font-label text-label-lg shadow-glass hover:-translate-y-px hover:shadow-floating transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <Icon name="download" className="text-[20px]" />
        <span>Download APK</span>
      </a>
    </div>
  );
}
