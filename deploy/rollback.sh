#!/bin/bash
# ============================================
# MisenHR — Emergency Rollback (Runs on VPS)
# ============================================
# Usage: ./rollback.sh [--api|--web|--both]
# Rolls back to the previous Docker image tagged as :rollback

set -euo pipefail

COMPOSE_DIR="$HOME/MisenHR/deploy"
COMPOSE_CMD="docker compose -f $COMPOSE_DIR/docker-compose.yml"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log()     { echo -e "${BLUE}[ROLLBACK]${NC} $1"; }
success() { echo -e "${GREEN}[   OK   ]${NC} $1"; }
fail()    { echo -e "${RED}[  FAIL  ]${NC} $1"; exit 1; }

ROLLBACK_API=true
ROLLBACK_WEB=true

for arg in "$@"; do
  case $arg in
    --api)  ROLLBACK_WEB=false ;;
    --web)  ROLLBACK_API=false ;;
    --both) ;;
    *) echo -e "${RED}Unknown flag: $arg${NC}"; exit 1 ;;
  esac
done

echo ""
echo -e "${YELLOW}╔══════════════════════════════════════════╗${NC}"
echo -e "${YELLOW}║     ⚠️  MisenHR — EMERGENCY ROLLBACK    ║${NC}"
echo -e "${YELLOW}╚══════════════════════════════════════════╝${NC}"
echo ""

# Method 1: Docker image rollback (fast, ~5s)
rollback_service() {
  local service=$1
  local image="misenhr-$service"

  if docker image inspect "$image:rollback" > /dev/null 2>&1; then
    log "Rolling back $service via Docker image tag..."
    docker tag "$image:rollback" "$image:latest"
    $COMPOSE_CMD up -d --no-deps --force-recreate "$service"
    success "$service rolled back to previous image"
  else
    # Method 2: Git rollback (slower, requires rebuild)
    log "No rollback image found for $service. Using git rollback..."
    cd "$HOME/MisenHR"
    git checkout HEAD~1
    cd "$COMPOSE_DIR"
    $COMPOSE_CMD build "$service"
    $COMPOSE_CMD up -d --no-deps --force-recreate "$service"
    success "$service rolled back via git (HEAD~1)"
  fi
}

if [ "$ROLLBACK_API" = true ]; then
  rollback_service "api"
fi

if [ "$ROLLBACK_WEB" = true ]; then
  rollback_service "web"
fi

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║      ✅ Rollback Complete!               ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════╝${NC}"
echo ""

$COMPOSE_CMD ps
