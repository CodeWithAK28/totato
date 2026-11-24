#!/usr/bin/env bash
# Phone test mode: run the dev server so QR codes point at this Mac's
# Wi-Fi address instead of "localhost", letting a phone on the SAME Wi-Fi
# scan a code and open the listening page.
#
# Development only — never print QR codes made in this mode.
set -euo pipefail

IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
if [[ -z "$IP" ]]; then
  echo "Couldn't find this Mac's Wi-Fi address. Are you connected to Wi-Fi?" >&2
  exit 1
fi

export NEXT_PUBLIC_SITE_URL="http://${IP}:3000"
echo ""
echo "  📱 Phone test mode"
echo "  QR codes will point to: ${NEXT_PUBLIC_SITE_URL}"
echo "  Your phone must be on the same Wi-Fi as this Mac."
echo ""
# A variable set here takes priority over the value in .env.local.
exec next dev --hostname 0.0.0.0 --port 3000
