import "server-only";
import { z } from "zod";

/**
 * Server-only secrets. `import "server-only"` makes the build fail if any
 * browser (Client Component) code ever imports this file, so the secret key
 * cannot be bundled into JavaScript sent to users.
 */
const serverEnvSchema = z.object({
  SUPABASE_SECRET_KEY: z
    .string()
    .startsWith("sb_secret_", "Expected a Supabase secret key (sb_secret_…)"),
  // Shared secret for the scheduled cleanup endpoint (/api/cron/cleanup).
  // Optional: without it the endpoint stays switched off.
  CRON_SECRET: z.string().min(32, "CRON_SECRET must be at least 32 characters").optional(),
  // "true" ONLY while testing production on a temporary *.vercel.app address.
  // QR codes still work but are labelled "don't print". Remove once the real domain is set.
  ALLOW_TEMPORARY_SITE_URL: z.enum(["true", "false"]).optional(),
  // Set automatically by Vercel: "production" | "preview" | "development".
  VERCEL_ENV: z.enum(["production", "preview", "development"]).optional(),
});

const parsed = serverEnvSchema.safeParse({
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  CRON_SECRET: process.env.CRON_SECRET || undefined,
  ALLOW_TEMPORARY_SITE_URL: process.env.ALLOW_TEMPORARY_SITE_URL || undefined,
  VERCEL_ENV: process.env.VERCEL_ENV,
});

if (!parsed.success) {
  const problems = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid server environment variables:\n${problems}\nCheck .env.local against .env.example.`);
}

export const serverEnv = {
  supabaseSecretKey: parsed.data.SUPABASE_SECRET_KEY,
  cronSecret: parsed.data.CRON_SECRET ?? null,
  allowTemporarySiteUrl: parsed.data.ALLOW_TEMPORARY_SITE_URL === "true",
  isProductionDeployment: parsed.data.VERCEL_ENV === "production",
} as const;
