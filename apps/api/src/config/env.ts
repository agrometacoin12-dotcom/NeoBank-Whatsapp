import { config } from 'dotenv';
import { z } from 'zod';

config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().default('3001').transform(Number),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('24h'),
  ADMIN_EMAIL: z.string().email().default('admin@neobank.com'),
  ADMIN_PASSWORD: z.string().min(8).default('changeme123'),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_WHATSAPP_NUMBER: z.string().default('whatsapp:+14155238886'),
  APP_NAME: z.string().default('NeoBank'),
  CURRENCY: z.string().default('NGN'),
  CURRENCY_SYMBOL: z.string().default('₦'),
  MIN_TRANSFER_AMOUNT: z.string().default('100').transform(Number),
  MAX_DAILY_TRANSFER: z.string().default('1000000').transform(Number),
  TRANSFER_FEE: z.string().default('10').transform(Number),
  FRONTEND_URL: z.string().default('http://localhost:3000'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌  Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
