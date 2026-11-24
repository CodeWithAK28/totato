import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/dal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getListenUrl } from "@/lib/qr/listen-url";
import { generateQrPng, qrFileName } from "@/lib/qr/qr-code";

/**
 * GET /api/recordings/<id>/qr — download a recording's QR code as a PNG.
 *
 * Owner only: a signed-in user can only get QR codes for their own
 * recordings (the query below runs under Row Level Security).
 * Nothing is stored — the PNG is drawn fresh from the permanent listening
 * URL each time, so it always matches the recording.
 */
export async function GET(_request: NextRequest, context: RouteContext<"/api/recordings/[id]/qr">) {
  const user = await getCurrentUser();
  if (!user) return plain("Please log in to download QR codes.", 401);

  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) return plain("Recording not found.", 404);

  const supabase = await createSupabaseServerClient();
  const { data: recording, error } = await supabase
    .from("recordings")
    .select("public_id, title")
    .eq("id", id)
    .eq("status", "published")
    .maybeSingle();

  if (error) return plain("We couldn't load that recording. Please try again.", 500);
  if (!recording) return plain("Recording not found.", 404);

  let png: Buffer;
  try {
    png = await generateQrPng(getListenUrl(recording.public_id));
  } catch (err) {
    console.error("[qr] generation failed", { recordingId: id, reason: err instanceof Error ? err.message : "unknown" });
    return plain("We couldn't create this QR code right now. Please try again.", 500);
  }

  return new NextResponse(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="${qrFileName(recording.title)}"`,
      "Content-Length": String(png.length),
      // Private to this user; always regenerate so it can never go stale.
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function plain(message: string, status: number) {
  return new NextResponse(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
