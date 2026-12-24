import { formatIndianDate } from '@creditcompass/domain';

const KOLKATA = 'Asia/Kolkata';

export function getKolkataGreeting(date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-IN', { timeZone: KOLKATA, hour: 'numeric', hour12: false }).format(date),
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatKolkataLongDate(date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: KOLKATA,
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return formatIndianDate(date.toISOString());
  }
}

export function formatKolkataDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: KOLKATA,
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return formatIndianDate(iso);
  }
}

export function formatRelativeTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = now.getTime() - date.getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatIndianDate(iso);
}

export function getUserDisplayName(user: { user_metadata?: Record<string, unknown> } | null | undefined, fallback = 'there'): string {
  const meta = user?.user_metadata;
  const candidates = [meta?.full_name, meta?.name, meta?.display_name];
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) return value.trim().split(/\s+/)[0] ?? value.trim();
  }
  return fallback;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CC';
  if (parts.length === 1) return (parts[0] ?? 'C').slice(0, 2).toUpperCase();
  return `${(parts[0] ?? 'C')[0] ?? ''}${(parts[1] ?? 'C')[0] ?? ''}`.toUpperCase();
}

export function currencyLabel(): string {
  return 'INR';
}
