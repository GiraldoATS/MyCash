import "server-only";
import { z } from "zod";

const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1),
  /** HMAC key used to hash emails/IPs in auth_attempts. */
  AUTH_ATTEMPTS_SECRET: z.string().min(32),
});

export const serverEnv = serverSchema.parse({
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  AUTH_ATTEMPTS_SECRET: process.env.AUTH_ATTEMPTS_SECRET,
});
