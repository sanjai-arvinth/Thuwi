#!/usr/bin/env bash
# Start Thuwi and open it in the browser (macOS / Linux / WSL).
#   ./start.sh            build if needed, start, open browser
#   ./start.sh --fast     start without rebuilding
#   ./start.sh --stop     stop (takes a final backup on the way down)
#   ./start.sh --backup   back up now
#   ./start.sh --status   container + latest backups
#   ./start.sh --logs     follow logs
#   ./start.sh --dev      run without Docker (npm run dev)
#   ./start.sh --no-tunnel  start without the Cloudflare Tunnel (local only)
# With cloudflared installed and a named tunnel (~/.cloudflared/config.yml) it also runs
# "cloudflared tunnel run thuwi" in the background (CLOUDFLARE_TUNNEL_NAME to change).
set -euo pipefail
cd "$(dirname "$0")"

env_get() { # key default
  local v="${!1:-}"
  if [[ -z "$v" && -f .env ]]; then v="$(grep -E "^\s*$1\s*=" .env | tail -1 | cut -d= -f2- | tr -d '"'"'" | xargs || true)"; fi
  echo "${v:-$2}"
}
PORT="$(env_get THUWI_PORT 3000)"
URL="http://localhost:$PORT"
BACKUP_DIR="$(env_get THUWI_BACKUP_DIR ./backups)"
TUNNEL="$(env_get CLOUDFLARE_TUNNEL_TOKEN "")"
DOMAIN="$(env_get THUWI_DOMAIN "")"
# Public through a Cloudflare Tunnel? Then every compose command includes the tunnel overlay.
[[ -n "$TUNNEL" ]] && export COMPOSE_FILE="docker-compose.yml:deploy/docker-compose.tunnel.yml"

# Cloudflare Tunnel run by cloudflared installed on this computer.
TUNNEL_NAME="$(env_get CLOUDFLARE_TUNNEL_NAME thuwi)"
CF_CONFIG="$HOME/.cloudflared/config.yml"
CF_LOG="logs/cloudflared.log"
CF_PID="logs/cloudflared.pid"
public_host() {
  if [[ -n "$DOMAIN" ]]; then echo "$DOMAIN"; return; fi
  [[ -f "$CF_CONFIG" ]] && grep -m1 -oE 'hostname:[[:space:]]*[^[:space:]]+' "$CF_CONFIG" | awk '{print $2}'
}
our_tunnel() { [[ -f "$CF_PID" ]] && kill -0 "$(cat "$CF_PID")" 2>/dev/null && cat "$CF_PID"; }
stop_tunnel() {
  local p; p="$(our_tunnel || true)"
  [[ -n "$p" ]] && kill "$p" 2>/dev/null && echo "Tunnel stopped."
  rm -f "$CF_PID"
}
start_tunnel() {
  command -v cloudflared >/dev/null && [[ -f "$CF_CONFIG" ]] || return 0
  local st; st="$(curl -fsS "$URL/api/auth/status" 2>/dev/null || true)"
  if [[ "$st" == *'"hasAccounts":false'* && "$st" == *'"signupAllowed":true'* ]]; then
    stop_tunnel
    echo "Tunnel NOT started: no account yet and sign-up is open, so a stranger could claim Thuwi. Sign up at $URL first."
    return 0
  fi
  if [[ -z "$(our_tunnel || true)" ]]; then
    mkdir -p logs; rm -f "$CF_LOG"
    echo "Starting Cloudflare Tunnel '$TUNNEL_NAME'…"
    nohup cloudflared tunnel --no-autoupdate --logfile "$CF_LOG" run "$TUNNEL_NAME" >/dev/null 2>&1 &
    echo $! > "$CF_PID"
    for _ in $(seq 1 30); do
      sleep 1
      grep -q "Registered tunnel connection" "$CF_LOG" 2>/dev/null && break
      kill -0 "$(cat "$CF_PID")" 2>/dev/null || { echo "cloudflared exited — see $CF_LOG"; rm -f "$CF_PID"; return 0; }
    done
  fi
  echo "Public → https://$(public_host) (Cloudflare Tunnel '$TUNNEL_NAME')"
  [[ "$st" == *'"signupAllowed":true'* ]] && echo "Sign-up is OPEN to the internet: set ALLOW_SIGNUP=false in .env, then rerun."
  return 0
}
open_url() { (command -v open >/dev/null && open "$1") || (command -v xdg-open >/dev/null && xdg-open "$1") || true; }
wait_url() {
  for _ in $(seq 1 120); do
    curl -fsS -o /dev/null "$URL/login" 2>/dev/null && return 0
    sleep 1
  done
  return 1
}

case "${1:-}" in
  --dev)
    [[ -d node_modules ]] || npm install
    [[ -f .env ]] || cp .env.example .env
    (wait_url && open_url "$URL") &
    exec npm run dev ;;
  --logs) exec docker compose logs -f --tail 100 thuwi ;;
  --stop) stop_tunnel; docker compose stop; echo "Stopped. Data: thuwi-data volume · backups: $BACKUP_DIR"; exit 0 ;;
  # Restarting makes Thuwi snapshot every account on the way down (data is private behind logins).
  --backup) docker compose restart thuwi && find "$BACKUP_DIR" -name 'thuwi-*-shutdown.db.gz' -mmin -2 2>/dev/null; exit 0 ;;
  --status) docker compose ps; [[ -n "$(our_tunnel || true)" ]] && echo "Tunnel '$TUNNEL_NAME' running → https://$(public_host)" || echo "Tunnel: not started by this script"; find "$BACKUP_DIR" -name 'thuwi-*.db.gz' 2>/dev/null | sort | tail -3; exit 0 ;;
esac

docker info >/dev/null 2>&1 || { echo "Docker isn't running. Start it, or use ./start.sh --dev"; exit 1; }
# Create the backup folder as *you* so the container's non-root user can write to it.
mkdir -p "$BACKUP_DIR"
if [[ "$(uname)" == "Linux" ]] && [[ "$(stat -c %u "$BACKUP_DIR")" != "1000" ]]; then
  echo "Note: the container runs as uid 1000 — if backups fail, run: sudo chown 1000:1000 $BACKUP_DIR"
fi
if [[ "${1:-}" == "--fast" ]]; then docker compose up -d; else docker compose up -d --build; fi
echo "Waiting for Thuwi…"
if wait_url; then
  echo "Ready → $URL"
  if [[ -z "$TUNNEL" && "${1:-}" != "--no-tunnel" ]]; then start_tunnel; elif [[ "${1:-}" == "--no-tunnel" ]]; then stop_tunnel; fi
  [[ -n "$TUNNEL" && -n "$DOMAIN" ]] && echo "Public → https://$DOMAIN (through the Cloudflare Tunnel)"
  [[ -n "$TUNNEL" && "$(env_get ALLOW_SIGNUP true)" != "false" ]] && echo "Sign-up is OPEN to the internet: set ALLOW_SIGNUP=false in .env once your account exists, then rerun."
  open_url "$URL"
else echo "No answer after 2 min — ./start.sh --logs"; exit 1; fi
