"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Header link that shows which section you're in (recording pages count as Dashboard). */
export function CreatorNavLink({ href, matches, children }: { href: string; matches: string[]; children: string }) {
  const pathname = usePathname();
  const active = matches.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-lg px-2 py-2 text-sm font-medium whitespace-nowrap transition hover:bg-background hover:text-foreground sm:px-3 ${
        active ? "bg-background text-foreground" : "text-muted"
      }`}
    >
      {children}
    </Link>
  );
}
