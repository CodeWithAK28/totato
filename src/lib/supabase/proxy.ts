import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env/public";

/**
 * Runs before each matched request (called from src/proxy.ts).
 *
 * Supabase sessions use short-lived access tokens. This refreshes an expiring
 * token and writes the new cookie onto BOTH the request (so the page being
 * rendered sees it) and the response (so the browser stores it).
 *
 * Returns the response plus whether a user is signed in, so the proxy can
 * decide on redirects (added in Phase 3).
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(publicEnv.supabaseUrl, publicEnv.supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        // Cache-control headers that stop CDNs from caching auth responses.
        for (const [key, value] of Object.entries(headers)) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Do not put any code between createServerClient and getClaims():
  // getClaims() is what triggers the token refresh.
  // It also verifies the token's signature, unlike getSession().
  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims?.sub);

  return { response, isSignedIn };
}
