import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

/**
 * Next.js Proxy (formerly "middleware"): runs before matched routes render.
 *
 * Phase 2: keeps the Supabase session cookie fresh.
 * Phase 3: will also redirect signed-out visitors away from creator pages.
 *
 * This is a convenience layer only. Every Server Action and data query
 * checks the user again — security never depends on this file alone.
 */
export async function proxy(request: NextRequest) {
  const { response } = await updateSession(request);
  return response;
}

export const config = {
  matcher: [
    /*
     * Run on everything EXCEPT:
     * - /listen/... and /api/listen/... — public listening pages never need a session
     * - Next.js internals and static files (images, icons, fonts)
     */
    "/((?!listen|api/listen|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)",
  ],
};
