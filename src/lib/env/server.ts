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
  // Set automatically by Vercel: "production" | "preview" | "development".
  VERCEL_ENV: z.enum(["production", "preview", "development"]).optional(),
});

const parsed = serverEnvSchema.safeParse({
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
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
  isProductionDeployment: parsed.data.VERCEL_ENV === "production",
} as const;
