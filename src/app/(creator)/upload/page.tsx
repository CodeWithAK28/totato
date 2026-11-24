import type { Metadata } from "next";
import Link from "next/link";
import { UploadForm } from "@/components/recordings/upload-form";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "New recording" };

export default async function UploadPage() {
  await requireUser();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      <div>
        <Link href="/dashboard" className="text-sm text-muted underline-offset-4 hover:underline">
          ← Back to dashboard
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">New recording</h1>
        <p className="mt-1 text-muted">
          Upload your recording, add a cover and a message, and we&apos;ll turn it into a QR gift.
        </p>
      </div>
      <div className="rounded-2xl border border-border bg-surface p-5 sm:p-8">
        <UploadForm />
      </div>
    </div>
  );
}
