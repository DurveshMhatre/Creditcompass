/**
 * Reusable country/locale configuration interface for future multi-country support.
 * Only India (IN) is enabled in Phase 1.
 */
export interface CountryLocaleConfig {
  readonly country: string;
  readonly currency: string;
  readonly currencySymbol: string;
  readonly locale: string;
  readonly timezone: string;
  readonly dateFormat: string;
  readonly dialCode: string;
  readonly phoneDigits: number;
}

export const INDIA_DEFAULTS: CountryLocaleConfig = {
  country: 'IN',
  currency: 'INR',
  currencySymbol: '₹',
  locale: 'en-IN',
  timezone: 'Asia/Kolkata',
  dateFormat: 'DD/MM/YYYY',
  dialCode: '+91',
  phoneDigits: 10,
} as const;

export const SUPPORTED_LOCALE_CONFIGS: Readonly<Record<string, CountryLocaleConfig>> = {
  IN: INDIA_DEFAULTS,
};

export function getLocaleConfig(countryCode: string = INDIA_DEFAULTS.country): CountryLocaleConfig {
  const normalized = countryCode.trim().toUpperCase();
  const config = SUPPORTED_LOCALE_CONFIGS[normalized];
  if (!config) {
    throw new Error(`Unsupported country locale configuration: ${normalized}`);
  }
  return config;
}
