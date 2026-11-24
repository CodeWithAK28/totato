import { NextResponse, type NextRequest } from "next/server";
import { getFreshAudioUrl, isValidPublicId } from "@/lib/recordings/public";

/**
 * GET /api/listen/<public_id>/audio-url — public, no login.
 *
 * Signed audio links expire after a few hours. If a listener leaves the page
 * open longer and presses play again, the player calls this to get a new link
 * for THIS recording only. Deleted or unknown recordings get a 404.
 */
export async function GET(_request: NextRequest, context: RouteContext<"/api/listen/[publicId]/audio-url">) {
  const { publicId } = await context.params;
  const noStore = { "Cache-Control": "no-store" };

  if (!isValidPublicId(publicId)) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers: noStore });
  }

  try {
    const url = await getFreshAudioUrl(publicId);
    if (!url) return NextResponse.json({ error: "not_found" }, { status: 404, headers: noStore });
    return NextResponse.json({ url }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: noStore });
  }
}
