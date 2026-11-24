import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type RecordingSummary = {
  id: string;
  title: string;
  durationSeconds: number | null;
  createdAt: string;
};

/**
 * The signed-in user's published recordings, newest first.
 * Uses the user-scoped client, so Row Level Security guarantees only their
 * own rows can come back — even if this query had a bug.
 */
export async function listMyRecordings(): Promise<RecordingSummary[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("recordings")
    .select("id, title, duration_seconds, created_at")
    .eq("status", "published")
    .order("created_at", { ascending: false });

  if (error) throw new Error("Could not load recordings");

  return (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    durationSeconds: row.duration_seconds === null ? null : Number(row.duration_seconds),
    createdAt: row.created_at,
  }));
}
