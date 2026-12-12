import { z } from 'zod';

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    API_PREFIX: z.string().min(1).default('api/v1'),
    APP_NAME: z.string().min(1).default('Tienda Marketplace API'),

    CORS_ORIGINS: z.string().default('http://localhost:5173'),

    DATABASE_URL: z.string().min(1, 'DATABASE_URL es obligatoria'),
    DIRECT_URL: z.string().optional(),

    JWT_ACCESS_SECRET: z
      .string()
      .min(32, 'JWT_ACCESS_SECRET debe tener al menos 32 caracteres'),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_SECRET: z
      .string()
      .min(32, 'JWT_REFRESH_SECRET debe tener al menos 32 caracteres'),
    JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(90).default(7),

    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    COOKIE_DOMAIN: z.string().optional(),

    THROTTLE_TTL_MS: z.coerce.number().int().min(1000).default(60000),
    THROTTLE_LIMIT: z.coerce.number().int().min(5).default(100),

    STORAGE_DRIVER: z.enum(['local', 'supabase']).default('local'),
    LOCAL_UPLOAD_DIR: z.string().default('uploads'),
    PUBLIC_API_URL: z.string().url().default('http://localhost:3000'),
    MAX_IMAGE_SIZE_MB: z.coerce.number().min(0.5).max(10).default(3),

    SUPABASE_URL: z.string().optional(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
    SUPABASE_STORAGE_BUCKET: z.string().default('tienda-media'),

    TURNSTILE_ENABLED: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    TURNSTILE_SECRET_KEY: z.string().optional(),

    DEFAULT_CURRENCY: z.enum(['BOB', 'USD', 'PEN', 'ARS', 'CLP', 'MXN', 'COP']).default('BOB'),
    DEFAULT_PHONE_COUNTRY_CODE: z.string().default('+591'),
  })
  .superRefine((env, ctx) => {
    if (env.STORAGE_DRIVER === 'supabase') {
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            'SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY son obligatorias cuando STORAGE_DRIVER=supabase',
          path: ['SUPABASE_URL'],
        });
      }
    }
    if (env.TURNSTILE_ENABLED && !env.TURNSTILE_SECRET_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'TURNSTILE_SECRET_KEY es obligatoria cuando TURNSTILE_ENABLED=true',
        path: ['TURNSTILE_SECRET_KEY'],
      });
    }
    if (env.NODE_ENV === 'production' && env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'JWT_ACCESS_SECRET y JWT_REFRESH_SECRET deben ser distintos en producción',
        path: ['JWT_REFRESH_SECRET'],
      });
    }
  });

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Error de configuración en variables de entorno:\n${formatted}`);
  }
  return parsed.data;
}
