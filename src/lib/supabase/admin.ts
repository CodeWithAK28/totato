import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env/public";
import { serverEnv } from "@/lib/env/server";

/**
 * ⚠️ ADMIN client — uses the SECRET key and BYPASSES Row Level Security.
 *
 * Only use it where there is no logged-in user and we deliberately need
 * elevated access, with our own checks in code:
 *   - the public listening page (reads ONE published recording, safe columns only)
 *   - creating signed URLs for private storage objects on that page
 *   - storage cleanup jobs and account deletion
 *
 * Never use it for normal dashboard reads/writes — use createSupabaseServerClient().
 */
export function createSupabaseAdminClient() {
  return createClient(publicEnv.supabaseUrl, serverEnv.supabaseSecretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
