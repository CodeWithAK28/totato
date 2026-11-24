import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env/server";
import { cleanupStaleDrafts, sweepOrphanFiles } from "@/lib/recordings/upload-service";

/**
 * Scheduled maintenance, called by the host's cron (set up at deployment):
 *   1. removes uploads that were started but never finished
 *   2. removes files no recording uses any more
 *
 * Protected by a shared secret sent as "Authorization: Bearer <CRON_SECRET>"
 * (the format Vercel Cron uses). Without CRON_SECRET it is switched off.
 * It never returns anything about users or files, only counts.
 */
export async function GET(request: Request) {
  const secret = serverEnv.cronSecret;
  if (!secret) return Response.json({ error: "Not configured" }, { status: 503 });
  if (!isAuthorized(request.headers.get("authorization"), secret)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const drafts = await cleanupStaleDrafts();
    const files = await sweepOrphanFiles();
    return Response.json({ removedDrafts: drafts, removedFiles: files }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[cron/cleanup] failed:", error instanceof Error ? error.name : "unknown");
    return Response.json({ error: "Cleanup failed" }, { status: 500 });
  }
}

/** Constant-time comparison, so the secret can't be guessed by timing responses. */
function isAuthorized(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
