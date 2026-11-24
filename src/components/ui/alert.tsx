import type { ReactNode } from "react";

type AlertProps = {
  tone: "error" | "success" | "info";
  children: ReactNode;
};

const TONES = {
  error: "border-danger/30 bg-danger-surface text-danger",
  success: "border-success/30 bg-success-surface text-success",
  info: "border-border bg-background text-foreground",
};

/** Status message. role="alert" makes screen readers announce errors right away. */
export function Alert({ tone, children }: AlertProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-xl border px-4 py-3 text-sm ${TONES[tone]}`}
    >
      {children}
    </div>
  );
}
