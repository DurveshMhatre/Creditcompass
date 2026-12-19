import { z } from 'zod';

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
  DATABASE_MIGRATION_URL: z
    .string()
    .refine(
      (val) => val.startsWith('postgres://') || val.startsWith('postgresql://'),
      'DATABASE_MIGRATION_URL must be a postgres:// or postgresql:// connection string',
    )
    .optional(),
  DB_HEALTH_TIMEOUT_MS: z.coerce.number().int().min(200).max(15000).default(2000),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_JWKS_URL: z.string().url().optional(),
  SUPABASE_JWT_ISSUER: z.string().url().optional(),
  SUPABASE_JWT_AUDIENCE: z.string().min(1).default('authenticated'),
});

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
