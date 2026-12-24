import { Injectable, Logger } from '@nestjs/common';

const SENSITIVE_KEY_PATTERN =
  /(authorization|cookie|token|password|secret|prompt|amount[_ -]?paise|balance[_ -]?paise|credit[_ -]?score)/i;

function redactValue(value: unknown, depth = 0): unknown {
  if (depth >= 4) return '[REDACTED]';
  if (typeof value === 'string') {
    return value
      .replace(/(Bearer\s+)\S+/gi, '$1[REDACTED]')
      .replace(/([?&](?:token|key|secret|password)=)[^&#\s]+/gi, '$1[REDACTED]')
      .replace(/\b(prompt|amount[_ -]?paise|balance[_ -]?paise|credit[_ -]?score)\s*[:=]\s*[^,;]+/gi, '$1=[REDACTED]')
      .replace(/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED]');
  }
  if (Array.isArray(value)) return value.map((item) => redactValue(item, depth + 1));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        SENSITIVE_KEY_PATTERN.test(key) ? '[REDACTED]' : redactValue(child, depth + 1),
      ]),
    );
  }
  return value;
}

/** Structured application logger with mandatory redaction of credentials and financial fields. */
@Injectable()
export class RedactedLogger {
  private readonly logger = new Logger('CreditCompass');

  log(message: string, context?: Record<string, unknown>): void {
    this.logger.log(JSON.stringify(redactValue({ message, ...(context ?? {}) })));
  }

  warn(message: string, context?: Record<string, unknown>): void {
    this.logger.warn(JSON.stringify(redactValue({ message, ...(context ?? {}) })));
  }

  error(message: string, context?: Record<string, unknown>): void {
    this.logger.error(JSON.stringify(redactValue({ message, ...(context ?? {}) })));
  }

  redact<T>(value: T): T | unknown {
    return redactValue(value);
  }
}
