import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(1),
  JWT_REFRESH_SECRET: z.string().min(1),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('30d'),
  COOKIE_DOMAIN: z.string().optional(),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:3001'),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  MEDIA_PUBLIC_URL: z.string().default('http://localhost:4000/media'),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('auto'),
  S3_BUCKET: z.string().default('mermok-media'),
  S3_ACCESS_KEY: z.string().optional(),
  S3_SECRET_KEY: z.string().optional(),
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().default('Mermok <vertrieb@mermok.de>'),
  MAIL_SHOP_INBOX: z.string().default('orders@mermok.de'),
  /** Sender of internal shop notifications. Must differ from MAIL_SHOP_INBOX, otherwise mail clients
   *  treat the notification as "sent by me" and "Reply" goes back to the shop inbox instead of the customer. */
  MAIL_NOTIFY_FROM: z.string().optional(),
  /** Optional IMAP access to the shop mailbox: imports customer e-mails into Polpo Admin → Communication. */
  IMAP_HOST: z.string().optional(),
  IMAP_PORT: z.coerce.number().default(993),
  IMAP_SECURE: z
    .string()
    .optional()
    .transform((v) => v !== 'false'),
  IMAP_USER: z.string().optional(),
  IMAP_PASS: z.string().optional(),
  IMAP_FOLDERS: z.string().default('INBOX'),
  IMAP_IMPORT_DAYS: z.coerce.number().default(365),
  IMAP_SYNC_MINUTES: z.coerce.number().default(10),
  WEB_URL: z.string().default('http://localhost:3000'),
  ADMIN_URL: z.string().default('http://localhost:3001'),
  REVALIDATE_SECRET: z.string().default('change-me-revalidate'),
  /** two-factor sign-in is mandatory for ADMIN accounts; only the automated tests switch it off */
  ADMIN_2FA_REQUIRED: z
    .string()
    .default('true')
    .transform((v) => v !== 'false'),
  DEEPL_API_KEY: z.string().optional(),
  JOBS_ENABLED: z
    .string()
    .optional()
    .transform((v) => v !== 'false'),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${parsed.error.message}`);
  }
  return parsed.data;
}
