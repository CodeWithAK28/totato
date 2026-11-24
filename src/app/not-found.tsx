import Link from "next/link";
import { StatusPage, statusPrimaryAction } from "@/components/ui/status-page";

/** Any address that doesn't exist (listening links have their own page). */
export default function NotFound() {
  return (
    <StatusPage
      title="We couldn't find that page"
      actions={
        <Link href="/" className={statusPrimaryAction}>
          Go to the home page
        </Link>
      }
    >
      The link may be mistyped or out of date.
    </StatusPage>
  );
}
