import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/redirects";

/**
 * GET /auth/confirm — where links in Supabase emails land
 * (sign-up confirmation and password reset).
 *
 * Supports two link styles:
 *  1. ?token_hash=…&type=…  (recommended: works even if the email is opened
 *     on a different device/browser than the one used to sign up)
 *  2. ?code=…               (Supabase's default PKCE link: only works in the
 *     same browser that started the flow)
 *
 * On success the user gets a session cookie and is sent on to `next`.
 * On failure they get a friendly message, never a raw error.
 */

const ALLOWED_TYPES: EmailOtpType[] = ["signup", "email", "recovery", "email_change", "invite"];

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  // Password-reset links are recognised by `type=recovery` (token_hash links)
  // or by the `next` path we attach to them (Supabase's default links).
  const isRecovery = type === "recovery" || searchParams.get("next") === "/reset-password";

  const supabase = await createSupabaseServerClient();
  let ok = false;

  // If Supabase already rejected the link (e.g. ?error_code=otp_expired because
  // it was used or expired), skip straight to the friendly failure page.
  if (!searchParams.get("error_code") && !searchParams.get("error")) {
    if (tokenHash && type && ALLOWED_TYPES.includes(type)) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      ok = !error;
    } else if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      ok = !error;
    }
  }

  const fallback = isRecovery ? "/reset-password" : "/dashboard";
  const destination = ok
    ? safeNextPath(searchParams.get("next"), fallback)
    : isRecovery
      ? "/reset-password?expired=1" // shows "link expired, request a new one"
      : "/login?error=link_invalid";

  return NextResponse.redirect(new URL(destination, request.url));
}
