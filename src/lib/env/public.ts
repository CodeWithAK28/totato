import { z } from "zod";
import { normalizeSiteUrl } from "./site-url";

/**
 * Public (browser-safe) configuration.
 *
 * Next.js inlines NEXT_PUBLIC_* variables at build time, and it only does so
 * when they are written out literally as `process.env.NEXT_PUBLIC_X`.
 * That is why every variable is listed by name below instead of passing
 * `process.env` as a whole.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .startsWith("sb_publishable_", "Expected a Supabase publishable key (sb_publishable_…)"),
  NEXT_PUBLIC_SITE_URL: z.url(),
  NEXT_PUBLIC_MAX_AUDIO_MB: z.coerce.number().positive().max(500),
  NEXT_PUBLIC_MAX_AUDIO_DURATION_SECONDS: z.coerce.number().int().positive(),
  NEXT_PUBLIC_MAX_COVER_MB: z.coerce.number().positive().max(50),
});

const parsed = publicEnvSchema.safeParse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_MAX_AUDIO_MB: process.env.NEXT_PUBLIC_MAX_AUDIO_MB,
  NEXT_PUBLIC_MAX_AUDIO_DURATION_SECONDS: process.env.NEXT_PUBLIC_MAX_AUDIO_DURATION_SECONDS,
  NEXT_PUBLIC_MAX_COVER_MB: process.env.NEXT_PUBLIC_MAX_COVER_MB,
});

if (!parsed.success) {
  // Only variable NAMES are printed, never values.
  const problems = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid public environment variables:\n${problems}\nCheck .env.local against .env.example.`);
}

const env = parsed.data;
const MB = 1024 * 1024;

export const publicEnv = {
  supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
  supabasePublishableKey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  siteUrl: normalizeSiteUrl(env.NEXT_PUBLIC_SITE_URL),
} as const;

export const uploadLimits = {
  audioMaxBytes: env.NEXT_PUBLIC_MAX_AUDIO_MB * MB,
  audioMaxDurationSeconds: env.NEXT_PUBLIC_MAX_AUDIO_DURATION_SECONDS,
  coverMaxBytes: env.NEXT_PUBLIC_MAX_COVER_MB * MB,
} as const;
