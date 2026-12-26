import { z } from 'zod';

/**
 * Strict environment boolean parser. JavaScript's Boolean("false") is true,
 * so z.coerce.boolean() is unsafe for privacy/security flags.
 * Unset/empty values use the supplied default; invalid strings fail validation.
 */
function envBoolean(defaultValue: boolean) {
  return z.preprocess((value) => {
    if (value === undefined || value === null) return defaultValue;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (normalized === '') return defaultValue;
      if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
      if (['false', '0', 'no', 'off'].includes(normalized)) return false;
    }
    return value;
  }, z.boolean());
}

function emptyToUndefined(value: unknown): unknown {
  return typeof value === 'string' && value.trim() === '' ? undefined : value;
}

const optionalString = z.preprocess(emptyToUndefined, z.string().min(1).optional());
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());
const optionalEmail = z.preprocess(emptyToUndefined, z.string().email().optional());

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().min(1).default('127.0.0.1'),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .refine(
      (val) => val.startsWith('postgres://') || val.startsWith('postgresql://'),
      'DATABASE_URL must be a postgres:// or postgresql:// connection string',
    ),
  DATABASE_MIGRATION_URL: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .refine(
        (val) => val.startsWith('postgres://') || val.startsWith('postgresql://'),
        'DATABASE_MIGRATION_URL must be a postgres:// or postgresql:// connection string',
      )
      .optional(),
  ),
  DB_HEALTH_TIMEOUT_MS: z.coerce.number().int().min(200).max(15000).default(2000),
  SUPABASE_URL: optionalUrl,
  SUPABASE_JWKS_URL: optionalUrl,
  SUPABASE_JWT_ISSUER: optionalUrl,
  SUPABASE_JWT_AUDIENCE: z.string().min(1).default('authenticated'),
  // Server-only Supabase service-role credential for MFA factor lookups.
  // Leave empty to run without API-side MFA enforcement (legacy/local mode).
  SUPABASE_SERVICE_ROLE_KEY: optionalString,

  // Phase 4: Server-only AI provider configuration (never exposed to clients)
  GROQ_API_KEY: optionalString,
  GROQ_MODEL: z.string().min(1).default('llama-3.3-70b-versatile'),
  GROQ_BASE_URL: z.string().url().default('https://api.groq.com/openai/v1'),
  GROQ_ALLOW_PERSONALIZED: envBoolean(false),

  OPENROUTER_API_KEY: optionalString,
  OPENROUTER_MODEL: z.string().min(1).default('meta-llama/llama-3.3-70b-instruct:free'),
  OPENROUTER_BASE_URL: z.string().url().default('https://openrouter.ai/api/v1'),
  OPENROUTER_ALLOW_PERSONALIZED: envBoolean(false),

  AI_PRIMARY_PROVIDER: z.enum(['groq', 'openrouter']).default('groq'),
  AI_FALLBACK_PROVIDER: z.enum(['groq', 'openrouter', 'none']).default('openrouter'),
  AI_PROVIDER_FALLBACK_ENABLED: envBoolean(true),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(20000),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).max(3).default(1),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(64).max(4096).default(1024),
  AI_MAX_CONTEXT_TOKENS: z.coerce.number().int().min(256).max(16000).default(4096),
  AI_DAILY_USER_LIMIT: z.coerce.number().int().min(1).max(500).default(40),

  // Phase 5.2: Notification delivery worker & channel providers (server-only)
  NOTIFICATION_WORKER_ENABLED: envBoolean(false),
  NOTIFICATION_WORKER_INTERVAL_MS: z.coerce.number().int().min(5000).max(600_000).default(30_000),
  NOTIFICATION_WORKER_BATCH_SIZE: z.coerce.number().int().min(1).max(100).default(25),
  NOTIFICATION_WORKER_LEASE_SECONDS: z.coerce.number().int().min(5).max(3600).default(60),
  NOTIFICATION_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(3),
  NOTIFICATION_RETRY_BASE_SECONDS: z.coerce.number().int().min(5).max(86_400).default(60),
  NOTIFICATION_DELIVERY_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30_000).default(8000),

  NOTIFICATION_EMAIL_ENABLED: envBoolean(false),
  NOTIFICATION_EMAIL_PROVIDER_URL: optionalUrl,
  NOTIFICATION_EMAIL_API_KEY: optionalString,
  NOTIFICATION_EMAIL_FROM: optionalEmail,
  /** Test-only recipient; production recipient sourcing remains disabled until approved. */
  NOTIFICATION_EMAIL_TEST_RECIPIENT: optionalEmail,

  NOTIFICATION_PUSH_ENABLED: envBoolean(false),
  NOTIFICATION_EXPO_PUSH_URL: z.string().url().default('https://exp.host/--/api/v2/push/send'),

  // Phase 5.3/5.4: Security and deployment logging configuration
  LOG_LEVEL: z.enum(['error', 'warn', 'log', 'debug', 'verbose']).default('log'),
  CLIENT_ERROR_REPORTING_ENABLED: envBoolean(false),
  API_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(10_000).default(60),
  CORS_ALLOWED_ORIGINS: z.string().optional().refine((value) => {
    if (!value) return true;
    return value.split(',').every((item) => {
      const origin = item.trim();
      try {
        const parsed = new URL(origin);
        const isLocalHttp = parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname);
        return (parsed.protocol === 'https:' || isLocalHttp) && parsed.origin === origin;
      } catch {
        return false;
      }
    });
  }, 'CORS_ALLOWED_ORIGINS must be a comma-separated list of HTTPS origins (HTTP is allowed only for localhost)'),
  LOG_REDACTION_LEVEL: z.enum(['minimal', 'full']).default('full'),
}).superRefine((env, context) => {
  if (env.NODE_ENV === 'production' && !env.CORS_ALLOWED_ORIGINS?.trim()) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['CORS_ALLOWED_ORIGINS'],
      message: 'CORS_ALLOWED_ORIGINS is required in production',
    });
  }
  if (env.NODE_ENV === 'production' && ['debug', 'verbose'].includes(env.LOG_LEVEL)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['LOG_LEVEL'],
      message: 'LOG_LEVEL cannot be debug or verbose in production',
    });
  }
  if (env.NODE_ENV === 'production' && env.LOG_REDACTION_LEVEL !== 'full') {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['LOG_REDACTION_LEVEL'],
      message: 'LOG_REDACTION_LEVEL must be full in production',
    });
  }
  if (env.NOTIFICATION_EMAIL_ENABLED && (
    !env.NOTIFICATION_EMAIL_PROVIDER_URL ||
    !env.NOTIFICATION_EMAIL_API_KEY ||
    !env.NOTIFICATION_EMAIL_FROM ||
    !env.NOTIFICATION_EMAIL_TEST_RECIPIENT
  )) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['NOTIFICATION_EMAIL_ENABLED'],
      message: 'Email delivery requires provider URL, API key, sender, and approved test recipient',
    });
  }
  if (env.SUPABASE_SERVICE_ROLE_KEY && !env.SUPABASE_URL) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['SUPABASE_SERVICE_ROLE_KEY'],
      message: 'SUPABASE_SERVICE_ROLE_KEY requires SUPABASE_URL for API-side MFA enforcement',
    });
  }
  if (env.NODE_ENV === 'production' && env.NOTIFICATION_EMAIL_ENABLED) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['NOTIFICATION_EMAIL_ENABLED'],
      message: 'Production email delivery remains disabled until per-user recipient sourcing is approved',
    });
  }
})

export type AppEnv = z.infer<typeof EnvSchema>;

/**
 * Validates process.env using Zod without ever logging secret values.
 */
export function loadAndValidateEnv(raw: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    const keys = [...new Set(parsed.error.issues.map((i) => `${i.path.join('.') || 'env'}: ${i.message}`))];
    throw new Error(`Invalid environment configuration:\n- ${keys.join('\n- ')}`);
  }
  return parsed.data;
}
