/**
 * Where to send a user after login, based on a `?next=` query parameter.
 *
 * Without this check, an attacker could send someone a link like
 *   /login?next=https://evil.example
 * and our app would forward the freshly logged-in user to a fake site
 * (an "open redirect"). We only allow paths on our own site.
 */

export const DEFAULT_AFTER_LOGIN = "/dashboard";

export function safeNextPath(next: unknown, fallback = DEFAULT_AFTER_LOGIN): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 512) {
    return fallback;
  }
  // Must be a path on this site: starts with "/" but not "//" or "/\" (which
  // browsers treat as "another host"), and contains no control characters.
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  if (/[\u0000-\u001f\\]/.test(next)) {
    return fallback;
  }
  // Final check: resolving it must stay on our own origin.
  const base = "http://internal.invalid";
  const resolved = new URL(next, base);
  if (resolved.origin !== base) {
    return fallback;
  }
  return resolved.pathname + resolved.search;
}

/** Routes that require a signed-in creator. */
export const PROTECTED_PREFIXES = ["/dashboard", "/upload", "/recordings", "/settings"] as const;

/** Pages a signed-in user has no reason to see. */
export const SIGNED_OUT_ONLY = ["/login", "/register"] as const;

export function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
