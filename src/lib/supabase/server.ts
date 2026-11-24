import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env/public";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 *
 * It acts AS THE LOGGED-IN USER (via their session cookie), so Row Level
 * Security still applies. This is the client to use for almost everything.
 *
 * Create a new one per request — never share it between requests.
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(publicEnv.supabaseUrl, publicEnv.supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components are not allowed to set cookies. That's fine:
          // src/proxy.ts refreshes the session cookie before the page renders.
        }
      },
    },
  });
}
