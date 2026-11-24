"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env/public";
import { friendlyAuthError } from "./errors";
import { safeNextPath } from "./redirects";
import { fieldErrorsFrom, type FormState } from "./form-state";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "./validation";

/**
 * Server Actions for authentication. These run ONLY on the server.
 * The browser sends the form data; we validate it again here because
 * browser-side checks can be skipped by anyone sending requests directly.
 */

function emailOf(formData: FormData): string {
  return String(formData.get("email") ?? "").slice(0, 254);
}

// ---------- Register ----------

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error), email: emailOf(formData) };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      // Where the link in the confirmation email lands.
      emailRedirectTo: `${publicEnv.siteUrl}/auth/confirm?next=/dashboard`,
    },
  });

  if (error) {
    return { status: "error", message: friendlyAuthError(error), email: parsed.data.email };
  }

  // Same message whether or not the email was already registered, so this
  // form can't be used to discover who has an account.
  return {
    status: "success",
    message: `We've sent a confirmation link to ${parsed.data.email}. Open it to activate your account.`,
    email: parsed.data.email,
  };
}

// ---------- Login ----------

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error), email: emailOf(formData) };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { status: "error", message: friendlyAuthError(error), email: parsed.data.email };
  }

  // redirect() must be outside try/catch: it works by throwing.
  redirect(safeNextPath(formData.get("next")));
}

// ---------- Logout ----------

export async function logoutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  // scope "local" signs out this browser only, not the user's other devices.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?signed_out=1");
}

// ---------- Forgot password ----------

export async function forgotPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error), email: emailOf(formData) };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${publicEnv.siteUrl}/auth/confirm?next=/reset-password`,
  });

  // Only surface rate limits; everything else gets the same neutral reply
  // so nobody can test which emails have accounts.
  if (error && (error.status === 429 || error.code?.startsWith("over_"))) {
    return { status: "error", message: friendlyAuthError(error), email: parsed.data.email };
  }

  return {
    status: "success",
    message: `If an account exists for ${parsed.data.email}, we've sent a link to reset the password.`,
    email: parsed.data.email,
  };
}

// ---------- Reset password (user arrived via the email link) ----------

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  const supabase = await createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return {
      status: "error",
      message: "This reset link has expired. Please request a new one.",
    };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return { status: "error", message: friendlyAuthError(error) };
  }

  redirect("/dashboard?password_updated=1");
}
