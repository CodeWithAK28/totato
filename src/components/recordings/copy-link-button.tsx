"use client";

import { useState } from "react";

export function CopyLinkButton({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2500);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold hover:bg-background"
    >
      <span aria-live="polite">{state === "copied" ? "Copied!" : state === "failed" ? "Copy failed" : "Copy link"}</span>
    </button>
  );
}
