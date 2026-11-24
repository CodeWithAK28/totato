"use client";

import Link from "next/link";
import { StatusPage, statusPrimaryAction, statusSecondaryAction } from "@/components/ui/status-page";

/**
 * Shown if a page crashes unexpectedly. Never displays the error itself:
 * technical details stay in the server logs (Next.js only sends a digest).
 */
export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <StatusPage
      title="Something went wrong"
      actions={
        <>
          <button type="button" onClick={() => retry()} className={statusPrimaryAction}>
            Try again
          </button>
          <Link href="/" className={statusSecondaryAction}>
            Go to the home page
          </Link>
        </>
      }
    >
      Sorry, this page couldn&apos;t load. Please try again in a moment.
    </StatusPage>
  );
}
