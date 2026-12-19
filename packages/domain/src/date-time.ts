import { INDIA_DEFAULTS, type CountryLocaleConfig } from './locale-config.js';

function toValidDate(input: Date | string): Date {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid date input');
  }
  return date;
}

/**
 * Formats a UTC Date or ISO timestamp into Indian DD/MM/YYYY format in Asia/Kolkata timezone.
 */
export function formatIndianDate(
  input: Date | string,
  config: Pick<CountryLocaleConfig, 'locale' | 'timezone'> = INDIA_DEFAULTS,
): string {
  const date = toValidDate(input);
  const parts = new Intl.DateTimeFormat(config.locale, {
    timeZone: config.timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);

  const day = parts.find((p) => p.type === 'day')?.value ?? '';
  const month = parts.find((p) => p.type === 'month')?.value ?? '';
  const year = parts.find((p) => p.type === 'year')?.value ?? '';
  return `${day}/${month}/${year}`;
}

/**
 * Formats a UTC Date or ISO timestamp into Indian date + time string in Asia/Kolkata timezone.
 */
export function formatIndianDateTime(
  input: Date | string,
  config: Pick<CountryLocaleConfig, 'locale' | 'timezone'> = INDIA_DEFAULTS,
): string {
  const date = toValidDate(input);
  return new Intl.DateTimeFormat(config.locale, {
    timeZone: config.timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}
