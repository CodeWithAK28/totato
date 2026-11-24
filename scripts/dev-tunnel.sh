#!/usr/bin/env bash
# Tunnel test mode: gives this Mac a temporary public https address through a
# free Cloudflare "quick tunnel", so a phone on ANY network (other Wi-Fi,
# mobile data) can scan a QR code and open the listening page.
#
# Use this when `npm run dev:phone` can't connect because the Wi-Fi blocks
# devices from reaching each other (common on college/office networks).
#
# Development only: the address is random, changes every run, and stops
# working when you press Ctrl+C. Never print QR codes made in this mode.
# While it runs, anyone who knows the random address can open the dev site.
set -euo pipefail
PORT="${PORT:-3000}"

if ! command -v cloudflared >/dev/null 2>&1; then
  echo "cloudflared isn't installed. Install it with:  brew install cloudflared" >&2
  exit 1
fi
if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Something is already running on port $PORT (probably another dev server)." >&2
  echo "Stop it with Ctrl+C in its terminal, then run this again." >&2
  exit 1
fi

LOG="$(mktemp -t totato-tunnel)"
cloudflared tunnel --no-autoupdate --url "http://localhost:$PORT" >"$LOG" 2>&1 &
TUNNEL_PID=$!
cleanup() {
  kill "$TUNNEL_PID" 2>/dev/null || true
  rm -f "$LOG"
}
trap cleanup EXIT INT TERM

echo "Starting tunnel…"
URL=""
CONNECTED=""
for _ in $(seq 1 60); do
  URL="$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOG" | head -1 || true)"
  # Only hand out the address once Cloudflare can actually route it; a phone
  # that looks it up too early may remember "not found" for a while.
  if [[ -n "$URL" ]] && grep -q "Registered tunnel connection" "$LOG"; then
    CONNECTED=1
    break
  fi
  if ! kill -0 "$TUNNEL_PID" 2>/dev/null; then break; fi
  sleep 0.5
done
if [[ -z "$CONNECTED" ]]; then
  echo "Couldn't start the tunnel. cloudflared said:" >&2
  tail -20 "$LOG" >&2
  exit 1
fi

export NEXT_PUBLIC_SITE_URL="$URL"
echo ""
echo "  🌍 Tunnel test mode"
echo "  QR codes will point to: ${NEXT_PUBLIC_SITE_URL}"
echo "  Works from any network. Open the app on this Mac at http://localhost:$PORT"
echo "  Temporary: stops when you press Ctrl+C. Don't print these QR codes."
echo ""
# Not `exec`, so the trap above can shut the tunnel down when you stop the server.
# A variable set here takes priority over the value in .env.local.
next dev --port "$PORT"
