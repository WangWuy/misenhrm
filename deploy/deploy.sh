#!/bin/bash
# ============================================
# MisenHR — Quick Deploy from Local Mac
# ============================================
# Usage:
#   ./deploy.sh                  # commit + push + deploy all
#   ./deploy.sh --skip-push      # deploy only (code already pushed)
#   ./deploy.sh --api-only       # deploy API only
#   ./deploy.sh --web-only       # deploy Web only
#   ./deploy.sh -m "fix bug"     # custom commit message

set -euo pipefail

# ── Config ──────────────────────────────────
VPS_USER="wuy"
VPS_HOST="192.168.1.145"
VPS_PROJECT_DIR="~/MisenHR"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

# ── Colors ──────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# ── Flags ───────────────────────────────────
SKIP_PUSH=false
COMMIT_MSG=""
VPS_FLAGS=""

for arg in "$@"; do
  case $arg in
    --skip-push)  SKIP_PUSH=true ;;
    --api-only)   VPS_FLAGS="$VPS_FLAGS --api-only" ;;
    --web-only)   VPS_FLAGS="$VPS_FLAGS --web-only" ;;
    -m)           shift; COMMIT_MSG="$1" 2>/dev/null || true ;;
    *) 
      if [ -z "$COMMIT_MSG" ] && [[ "$arg" != -* ]]; then
        COMMIT_MSG="$arg"
      fi
      ;;
  esac
done

# ── Functions ───────────────────────────────
log()     { echo -e "${BLUE}[LOCAL]${NC} $1"; }
success() { echo -e "${GREEN}[  OK ]${NC} $1"; }
warn()    { echo -e "${YELLOW}[ WARN]${NC} $1"; }
fail()    { echo -e "${RED}[FAIL ]${NC} $1"; exit 1; }

# ── Pre-flight Checks ──────────────────────
echo ""
echo -e "${CYAN}╔══════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║     MisenHR — Deploy from Local Mac     ║${NC}"
echo -e "${CYAN}╚══════════════════════════════════════════╝${NC}"
echo ""

# Check SSH connectivity
log "Checking VPS connectivity..."
if ! ssh -o ConnectTimeout=5 -o BatchMode=yes "$VPS_USER@$VPS_HOST" "echo ok" > /dev/null 2>&1; then
  fail "Cannot reach VPS ($VPS_HOST). Are you on the same network?"
fi
success "VPS reachable"

START_TIME=$(date +%s)

# ── Step 1: Git Push ────────────────────────
if [ "$SKIP_PUSH" = false ]; then
  cd "$PROJECT_DIR"

  # Check for uncommitted changes
  if ! git diff --quiet HEAD 2>/dev/null || [ -n "$(git status --porcelain)" ]; then
    log "Uncommitted changes detected, committing..."

    # Default commit message with timestamp
    if [ -z "$COMMIT_MSG" ]; then
      COMMIT_MSG="deploy: $(date '+%Y-%m-%d %H:%M')"
    fi

    git add -A
    git commit -m "$COMMIT_MSG"
    success "Committed: $COMMIT_MSG"
  else
    log "Working tree clean, no commit needed"
  fi

  log "Pushing to origin/main..."
  git push origin main
  success "Pushed to GitHub"
else
  warn "Skipping push (--skip-push)"
fi

# ── Step 2: Deploy on VPS ───────────────────
log "Starting remote deployment..."
echo ""

ssh -t "$VPS_USER@$VPS_HOST" "bash $VPS_PROJECT_DIR/deploy/deploy-vps.sh $VPS_FLAGS"

# ── Summary ─────────────────────────────────
END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║    ✅ Full Deploy Complete! (${DURATION}s)        ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════╝${NC}"
echo ""
