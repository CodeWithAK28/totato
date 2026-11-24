import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";
import { Alert } from "@/components/ui/alert";
import { safeNextPath } from "@/lib/auth/redirects";

export const metadata: Metadata = { title: "Log in" };

const NOTICES: Record<string, { tone: "success" | "error" | "info"; text: string }> = {
  signed_out: { tone: "info", text: "You've been logged out." },
  link_invalid: {
    tone: "error",
    text: "That link is invalid or has expired. Please log in, or request a new link.",
  },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const noticeKey = params.signed_out ? "signed_out" : params.error === "link_invalid" ? "link_invalid" : null;
  const notice = noticeKey ? NOTICES[noticeKey] : null;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
      <p className="mt-1 mb-6 text-sm text-muted">Log in to manage your recordings.</p>

      {notice && (
        <div className="mb-4">
          <Alert tone={notice.tone}>{notice.text}</Alert>
        </div>
      )}

      <LoginForm next={next} />

      <p className="mt-6 text-center text-sm text-muted">
        New here?{" "}
        <Link href="/register" className="font-medium text-foreground underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </>
  );
}
