import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Data Access Layer for "who is the current user?".
 *
 * Every creator page and Server Action goes through these functions.
 * That's the real security check — the redirect in src/proxy.ts is only
 * a convenience.
 *
 * `cache()` makes repeated calls within ONE request reuse the same result,
 * so a layout and a page can both ask without two round trips.
 */

export type CurrentUser = {
  id: string;
  email: string;
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createSupabaseServerClient();
  // getUser() asks the Supabase Auth server, so a revoked or deleted
  // account is rejected even if its cookie still looks valid.
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? "" };
});

/** Use at the top of every creator page / action. Redirects if signed out. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
