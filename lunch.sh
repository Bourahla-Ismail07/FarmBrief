#!/usr/bin/env bash
# FarmBrief — one-command local dev launcher.
# Checks prerequisites first, flags anything missing, then starts
# engine + api + frontend. Does NOT start n8n automatically — that
# needs a manual --tunnel/publish step, see docs/02_Implementation_Guide.md §8.

set -uo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

FAIL=0

check() {
  local name="$1" cmd="$2" hint="$3"
  if eval "$cmd" > /dev/null 2>&1; then
    echo -e "${GREEN}[ok]${NC}   $name"
  else
    echo -e "${RED}[fail]${NC} $name — $hint"
    FAIL=1
  fi
}

echo "== Checking requirements =="
check "Node.js (>=18)"    "node -v | grep -qE 'v(1[89]|[2-9][0-9])'" "install Node 18+ from nodejs.org"
check "npm"               "command -v npm"                          "comes with Node.js"
check "Python 3.10+"      "python3 --version 2>/dev/null | grep -qE '3\.(1[0-9]|[2-9][0-9])' || python --version 2>/dev/null | grep -qE '3\.(1[0-9]|[2-9][0-9])'" "install Python 3.10+ from python.org"
check "psql (Postgres client)" "command -v psql" "install PostgreSQL client tools"

echo ""
echo "== Checking project files =="
check "root .env exists"           "test -f .env"                    "copy .env.example to .env and fill in DATABASE_URL"
check "farmbrief-web/.env exists"  "test -f farmbrief-web/.env"       "copy farmbrief-web/.env.example to farmbrief-web/.env"
check "engine/requirements.txt"    "test -f engine/requirements.txt"  "missing engine files — see docs/D1"
check "api/package.json"          "test -f api/package.json"         "missing api files — see docs/D2"
check "farmbrief-web/package.json" "test -f farmbrief-web/package.json" "missing frontend files — see docs/D05"

if [ "$FAIL" -eq 1 ]; then
  echo ""
  echo -e "${RED}One or more requirements are missing — fix the items above before continuing.${NC}"
  exit 1
fi

echo ""
echo -e "${GREEN}All requirements OK.${NC} Starting services..."
echo ""

# Track PIDs so we can clean up on Ctrl+C
PIDS=()
cleanup() {
  echo ""
  echo "Stopping all services..."
  for pid in "${PIDS[@]}"; do
    kill "$pid" 2>/dev/null
  done
  exit 0
}
trap cleanup INT TERM

# --- Engine ---
echo "Starting engine (port 8000)..."
( cd engine && (uvicorn server:app --port 8000 > ../engine.log 2>&1 &) )
sleep 2
if curl -s http://localhost:8000/health > /dev/null 2>&1 || curl -s http://localhost:8000/docs > /dev/null 2>&1; then
  echo -e "${GREEN}[ok]${NC}   engine reachable on :8000"
else
  echo -e "${YELLOW}[warn]${NC} engine not responding yet on :8000 — check engine.log"
fi

# --- API ---
echo "Starting API (port 4000)..."
( cd api && (node src/index.js > ../api.log 2>&1 &) )
sleep 2
if curl -s http://localhost:4000/health > /dev/null 2>&1; then
  echo -e "${GREEN}[ok]${NC}   api reachable on :4000"
else
  echo -e "${YELLOW}[warn]${NC} api not responding yet on :4000 — check api.log"
fi

# --- Frontend ---
echo "Starting frontend (port 5173)..."
( cd farmbrief-web && (npm run dev > ../frontend.log 2>&1 &) )
sleep 2
echo -e "${GREEN}[ok]${NC}   frontend starting on :5173 (check frontend.log if it doesn't load)"

echo ""
echo "=================================================="
echo " engine.log / api.log / frontend.log — tail these"
echo " if something looks wrong."
echo ""
echo " n8n is NOT started by this script — run separately:"
echo "   n8n start --tunnel"
echo " (see docs/02_Implementation_Guide.md §8)"
echo "=================================================="
echo ""
echo "Press Ctrl+C to stop engine/api/frontend."

# Keep the script alive so Ctrl+C can trigger cleanup
wait