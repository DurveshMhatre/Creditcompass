'use client';

import { useTheme } from '@/components/ThemeProvider';
import { THEME_OPTIONS } from '@/lib/theme';

/**
 * Segmented System / Light / Dark control. Used in Settings and Security &
 * Privacy; persists immediately through ThemeProvider.
 */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { preference, resolved, setPreference } = useTheme();

  return (
    <div
      role="radiogroup"
      aria-label="Appearance theme"
      className={`inline-flex items-center rounded-full border border-border bg-background/70 p-1 ${compact ? '' : 'w-full sm:w-auto'}`}
    >
      {THEME_OPTIONS.map((option) => {
        const selected = preference === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setPreference(option.value)}
            className={`inline-flex items-center justify-center gap-xs rounded-full px-md py-xs min-h-[36px] font-label text-label-md transition-colors ${
              selected
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            } ${compact ? '' : 'flex-1'}`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              {option.icon}
            </span>
            <span>{option.label}</span>
          </button>
        );
      })}
      <span className="sr-only" aria-live="polite">
        {resolved === 'dark' ? 'Dark theme active' : 'Light theme active'}
      </span>
    </div>
  );
}

/** Compact icon-only quick toggle for the top app bar: System → Light → Dark. */
export function QuickThemeToggle() {
  const { preference, resolved, setPreference } = useTheme();
  const next = preference === 'system' ? 'light' : preference === 'light' ? 'dark' : 'system';
  const icon = preference === 'system' ? 'brightness_auto' : resolved === 'dark' ? 'dark_mode' : 'light_mode';
  const label = `Theme: ${preference === 'system' ? 'System' : resolved === 'dark' ? 'Dark' : 'Light'}. Switch to ${next}.`;

  return (
    <button
      type="button"
      onClick={() => setPreference(next)}
      aria-label={label}
      title={label}
      className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-border glass-soft text-on-surface hover:bg-surface-container-low transition-colors"
    >
      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
        {icon}
      </span>
    </button>
  );
}
