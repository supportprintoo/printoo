import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  FRONTEND_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  DATABASE_URL: z.string().url().optional(),
  DATABASE_SSL: z.enum(['require', 'disable']).default('require'),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_ANON_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  RAZORPAY_KEY_ID: z.string().min(1).optional(),
  RAZORPAY_KEY_SECRET: z.string().min(1).optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().min(1).optional(),
  RAZORPAY_API_BASE_URL: z.string().url().default('https://api.razorpay.com'),
  CLEANUP_ENABLED: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  CLEANUP_CRON: z.string().default('* * * * *'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development')
});

export const env = envSchema.parse(process.env);

export const hasSupabaseConfig = Boolean(
  env.SUPABASE_URL && env.SUPABASE_ANON_KEY && env.SUPABASE_SERVICE_ROLE_KEY
);

export const hasDatabaseConfig = Boolean(env.DATABASE_URL);

export const hasRazorpayConfig = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET);

export function getProductionEnvIssues(config = env) {
  if (config.NODE_ENV !== 'production') return [];
  const issues = [];
  if (!config.DATABASE_URL) issues.push('DATABASE_URL is required for Railway PostgreSQL.');
  const supabaseValues = [config.SUPABASE_URL, config.SUPABASE_ANON_KEY, config.SUPABASE_SERVICE_ROLE_KEY];
  if (supabaseValues.some(Boolean) && supabaseValues.some((value) => !value)) issues.push('SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY must be configured together.');
  if (supabaseValues.some((value) => !value)) issues.push('Supabase production credentials are required.');
  const frontendOrigins = String(config.FRONTEND_ORIGIN).split(',').map((origin) => origin.trim()).filter(Boolean);
  if (!frontendOrigins.length || frontendOrigins.some((origin) => !origin.startsWith('https://'))) issues.push('FRONTEND_ORIGIN must use HTTPS in production.');
  const razorpayValues = [config.RAZORPAY_KEY_ID, config.RAZORPAY_KEY_SECRET, config.RAZORPAY_WEBHOOK_SECRET];
  if (razorpayValues.some(Boolean) && razorpayValues.some((value) => !value)) issues.push('RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET must be configured together.');
  return issues;
}
