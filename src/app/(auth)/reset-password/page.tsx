import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Alert } from "@/components/ui/alert";
import { getCurrentUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Choose a new password" };

/**
 * Reached from the password-reset email. /auth/confirm has already verified
 * the link and signed the user in with a short-lived recovery session.
 */
export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);

  if (!user || params.expired) {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">Link expired</h1>
        <div className="mt-4 flex flex-col gap-4">
          <Alert tone="error">
            This password reset link is invalid or has expired. Reset links work once and only for a
            limited time.
          </Alert>
          <Link
            href="/forgot-password"
            className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            Request a new link
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-1 mb-6 text-sm text-muted">For {user.email}</p>
      <ResetPasswordForm />
    </>
  );
}
