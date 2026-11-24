import { Logo } from "@/components/brand/logo";

/**
 * Shared frame for login / register / password pages.
 * "(auth)" in parentheses is a route group: it shares this layout
 * without adding "/auth" to the URL.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-12">
      <div className="mb-8">
        <Logo />
      </div>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        {children}
      </div>
    </main>
  );
}
