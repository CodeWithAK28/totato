/**
 * Turns Supabase auth errors into short, friendly messages.
 * Raw error text is never shown to users (it can leak internals and is
 * often confusing); unknown errors get a generic message.
 */

type AuthErrorLike = { name?: string; code?: string; status?: number } | null | undefined;

const MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password don't match. Please try again.",
  email_not_confirmed:
    "Please confirm your email first — check your inbox for the link we sent.",
  over_email_send_rate_limit:
    "We've sent too many emails recently. Please wait a few minutes and try again.",
  over_request_rate_limit: "Too many attempts. Please wait a minute and try again.",
  weak_password: "That password is too easy to guess. Try a longer or less common one.",
  same_password: "Your new password must be different from your current one.",
  email_address_invalid: "That email address can't be used. Please try another.",
  signup_disabled: "New sign-ups are temporarily closed.",
  otp_expired: "This link has expired. Please request a new one.",
  session_not_found: "Your session has expired. Please log in again.",
};

export const GENERIC_AUTH_ERROR = "Something went wrong. Please try again in a moment.";

export function friendlyAuthError(error: AuthErrorLike): string {
  if (!error) return GENERIC_AUTH_ERROR;
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code];
  if (error.status === 429) return MESSAGES.over_request_rate_limit;
  // Unexpected: record it in the server logs (type/code only — no emails,
  // passwords or tokens) so it can be investigated. Users see a generic message.
  console.error("[auth] unexpected auth error", {
    name: error.name,
    code: error.code,
    status: error.status,
  });
  return GENERIC_AUTH_ERROR;
}
