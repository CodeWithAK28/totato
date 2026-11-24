import { createBrowserClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env/public";

/**
 * Supabase client for Client Components (code running in the browser).
 * Uses the publishable key, so it can only do what Row Level Security allows
 * for the logged-in user.
 */
export function createSupabaseBrowserClient() {
  return createBrowserClient(publicEnv.supabaseUrl, publicEnv.supabasePublishableKey);
}
