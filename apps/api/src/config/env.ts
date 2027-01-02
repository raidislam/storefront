import { z } from 'zod';

// Error messages name the variable only; values are never echoed back.
export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3001),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    REDIS_URL: z.string().min(1, 'REDIS_URL is required'),
    // 32 random bytes, base64 encoded.
    ENCRYPTION_KEY: z
      .string()
      .refine(
        (value) => Buffer.from(value, 'base64').length === 32,
        'ENCRYPTION_KEY must be 32 bytes in base64',
      ),
    ENCRYPTION_KEY_VERSION: z.coerce.number().int().positive().default(1),
    WEB_ORIGIN: z.url().default('http://localhost:3000'),
    SESSION_TTL_SECONDS: z.coerce.number().int().positive().default(28_800),
    // Pause between webhook worker runs; 0 turns the worker off.
    WORKER_INTERVAL_MS: z.coerce.number().int().min(0).default(5000),
    // Number of reverse proxies in front of the API (0 = none).
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  })
  .transform((env) => ({ ...env, WEB_ORIGIN: new URL(env.WEB_ORIGIN).origin }));

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (result.success) return result.data;
  const problems = result.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment: ${problems}`);
}
