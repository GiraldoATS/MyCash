import { z } from "zod";

/**
 * Public variables are inlined at build time, so they must be referenced
 * explicitly (process.env.NEXT_PUBLIC_X) instead of passing process.env.
 */
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.url(),
  NEXT_PUBLIC_PRIVACY_CONTROLLER_NAME: z.string().optional(),
  NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL: z.string().optional(),
  NEXT_PUBLIC_TELEGRAM_BOT_USERNAME: z.string().regex(/^\w{5,32}$/).optional(),
});

export const publicEnv = publicSchema.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_PRIVACY_CONTROLLER_NAME: process.env.NEXT_PUBLIC_PRIVACY_CONTROLLER_NAME || undefined,
  NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL: process.env.NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL || undefined,
  NEXT_PUBLIC_TELEGRAM_BOT_USERNAME: process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || undefined,
});
