import { INDIA_DEFAULTS } from './locale-config.js';

export interface MoneyPaise {
  readonly paise: bigint;
  readonly currency: string;
}

const ISO_CURRENCY_RE = /^[A-Z]{3}$/;

export function createMoneyPaise(
  paise: bigint | number,
  currency: string = INDIA_DEFAULTS.currency,
): MoneyPaise {
  const normalizedCurrency = currency.trim().toUpperCase();
  if (!ISO_CURRENCY_RE.test(normalizedCurrency)) {
    throw new Error(`Invalid ISO-4217 currency code: ${currency}`);
  }

  let normalizedPaise: bigint;
  if (typeof paise === 'bigint') {
    normalizedPaise = paise;
  } else if (Number.isSafeInteger(paise)) {
    normalizedPaise = BigInt(paise);
  } else {
    throw new Error('Monetary paise value must be a bigint or safe integer');
  }

  return { paise: normalizedPaise, currency: normalizedCurrency };
}

/**
 * Pure string-based digit grouping so BigInt formatting works identically in Node,
 * browsers, and React Native Hermes (where Intl.NumberFormat.format(BigInt) throws
 * "TypeError: Cannot convert BigInt to number") with zero floating-point drift.
 */
function groupIntegerDigits(digits: string, locale: string): string {
  if (digits.length <= 3) return digits;
  if (locale.toLowerCase().startsWith('en-in')) {
    const lastThree = digits.slice(-3);
    const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    return `${rest},${lastThree}`;
  }
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatIndianNumber(
  value: number | bigint,
  options?: { readonly maximumFractionDigits?: number; readonly locale?: string },
): string {
  const locale = options?.locale ?? INDIA_DEFAULTS.locale;
  if (typeof value === 'bigint') {
    const isNegative = value < 0n;
    const digits = (isNegative ? -value : value).toString();
    const grouped = groupIntegerDigits(digits, locale);
    return isNegative ? `-${grouped}` : grouped;
  }
  const formatter = new Intl.NumberFormat(locale, {
    maximumFractionDigits: options?.maximumFractionDigits ?? 2,
  });
  return formatter.format(value);
}

/**
 * Formats an integer-paise monetary amount using Indian numbering grouping (e.g. ₹1,25,000.50).
 * Keeps storage strictly numeric (bigint paise) and avoids floating-point rounding drift
 * and Hermes BigInt Intl.NumberFormat crashes.
 */
export function formatINR(
  money: MoneyPaise,
  options?: { readonly showPaise?: boolean; readonly locale?: string },
): string {
  if (money.currency !== 'INR') {
    throw new Error(`Expected INR currency for formatINR, received ${money.currency}`);
  }

  const locale = options?.locale ?? INDIA_DEFAULTS.locale;
  const isNegative = money.paise < 0n;
  const absPaise = isNegative ? -money.paise : money.paise;
  const wholeRupees = absPaise / 100n;
  const remainderPaise = absPaise % 100n;
  const showPaise = options?.showPaise ?? remainderPaise !== 0n;

  const groupedRupees = groupIntegerDigits(wholeRupees.toString(), locale);

  const prefix = isNegative ? `-${INDIA_DEFAULTS.currencySymbol}` : INDIA_DEFAULTS.currencySymbol;
  if (!showPaise) {
    return `${prefix}${groupedRupees}`;
  }
  const paiseStr = remainderPaise.toString().padStart(2, '0');
  return `${prefix}${groupedRupees}.${paiseStr}`;
}
