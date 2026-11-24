import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { matchesPrefix, PROTECTED_PREFIXES, SIGNED_OUT_ONLY } from "@/lib/auth/redirects";

/**
 * Next.js Proxy (formerly "middleware"): runs before matched routes render.
 *
 * 1. Keeps the Supabase session cookie fresh.
 * 2. Sends signed-out visitors from creator pages to /login (remembering
 *    where they were going), and signed-in users away from /login and /register.
 *
 * This is a convenience layer only. Every creator page and Server Action
 * checks the user again — security never depends on this file alone.
 */
export async function proxy(request: NextRequest) {
  const { response, isSignedIn } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  if (!isSignedIn && matchesPrefix(pathname, PROTECTED_PREFIXES)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname + search);
    return withSessionCookies(NextResponse.redirect(loginUrl), response);
  }

  if (isSignedIn && matchesPrefix(pathname, SIGNED_OUT_ONLY)) {
    return withSessionCookies(NextResponse.redirect(new URL("/dashboard", request.url)), response);
  }

  return response;
}

/** Keep any refreshed session cookies when we answer with a redirect instead. */
function withSessionCookies(redirect: NextResponse, sessionResponse: NextResponse) {
  for (const cookie of sessionResponse.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  return redirect;
}

export const config = {
  matcher: [
    /*
     * Run on everything EXCEPT:
     * - /listen/... and /api/listen/... — public listening pages never need a session
     * - Next.js internals and static files (images, icons, fonts)
     */
    "/((?!listen|api/listen|_next/static|_next/image|favicon.ico|apple-icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)",
  ],
};
