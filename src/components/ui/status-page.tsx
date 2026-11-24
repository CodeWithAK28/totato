import { LogoMark } from "@/components/brand/logo";

/** Centered message used by the 404 and error screens. */
export function StatusPage({
  title,
  children,
  actions,
}: {
  title: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <LogoMark className="size-16 rounded-2xl" />
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        <div className="text-muted text-pretty">{children}</div>
        {actions && <div className="mt-2 flex flex-col gap-3 sm:flex-row">{actions}</div>}
      </div>
    </main>
  );
}

export const statusPrimaryAction =
  "inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover";
export const statusSecondaryAction =
  "inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-semibold hover:bg-background";
