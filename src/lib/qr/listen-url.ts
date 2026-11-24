import "server-only";
import { publicEnv } from "@/lib/env/public";
import { serverEnv } from "@/lib/env/server";
import { assertProductionSiteUrl } from "@/lib/env/site-url";
import { buildListenUrl } from "./qr-code";

/**
 * The public listening address for a recording, built from NEXT_PUBLIC_SITE_URL.
 *
 * On the production deployment this REFUSES to produce a localhost, http,
 * *.vercel.app or storage address — so a QR code meant for printing can
 * never point somewhere temporary. (It throws; callers show a friendly error.)
 */
export function getListenUrl(publicId: string): string {
  if (serverEnv.isProductionDeployment) assertProductionSiteUrl(publicEnv.siteUrl);
  return buildListenUrl(publicEnv.siteUrl, publicId);
}

/**
 * True when QR codes point somewhere a phone elsewhere can't open
 * (local development). The UI shows a "don't print this" note.
 */
export function isDevelopmentSiteUrl(): boolean {
  try {
    assertProductionSiteUrl(publicEnv.siteUrl);
    return false;
  } catch {
    return true;
  }
}
