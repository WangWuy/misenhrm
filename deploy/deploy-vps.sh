#!/bin/bash
# ============================================
# MisenHR — Zero-Downtime Deploy (Runs on VPS)
# ============================================
# Called by: deploy.sh (from Mac) or GitHub Actions
# Usage: ./deploy-vps.sh [--api-only|--web-only|--skip-pull]

set -euo pipefail

# ── Config ──────────────────────────────────
PROJECT_DIR="$HOME/MisenHR"
COMPOSE_DIR="$PROJECT_DIR/deploy"
COMPOSE_CMD="docker compose -f $COMPOSE_DIR/docker-compose.yml"
HEALTH_TIMEOUT=180  # seconds to wait for health check
HEALTH_INTERVAL=3   # seconds between health checks

# ── Colors ──────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# ── Flags ───────────────────────────────────
DEPLOY_API=true
DEPLOY_WEB=true
SKIP_PULL=false

for arg in "$@"; do
  case $arg in
    --api-only)  DEPLOY_WEB=false ;;
    --web-only)  DEPLOY_API=false ;;
    --skip-pull) SKIP_PULL=true ;;
    *) echo -e "${RED}Unknown flag: $arg${NC}"; exit 1 ;;
  esac
done

# ── Functions ───────────────────────────────
log()     { echo -e "${BLUE}[DEPLOY]${NC} $1"; }
success() { echo -e "${GREEN}[  OK  ]${NC} $1"; }
warn()    { echo -e "${YELLOW}[ WARN ]${NC} $1"; }
fail()    { echo -e "${RED}[ FAIL ]${NC} $1"; exit 1; }

wait_healthy() {
  local service=$1
  local container="misenhr-$service"
  local elapsed=0
  local min_wait=60  # Don't treat 'unhealthy' as fatal until this many seconds

  log "Waiting for $container to be healthy..."

  while [ $elapsed -lt $HEALTH_TIMEOUT ]; do
    # First check if container is still running
    local running
    running=$(docker inspect --format='{{.State.Running}}' "$container" 2>/dev/null || echo "false")
    if [ "$running" = "false" ]; then
      log "Container $container is NOT running! Logs:"
      docker logs --tail 50 "$container" 2>&1 || true
      fail "$container exited/crashed during startup"
    fi

    local status
    status=$(docker inspect --format='{{if .State.Health}}{{.State.Health.Status}}{{else}}no-healthcheck{{end}}' "$container" 2>/dev/null || echo "not_found")

    case $status in
      healthy)
        success "$container is healthy (${elapsed}s)"
        return 0
        ;;
      unhealthy)
        if [ $elapsed -ge $min_wait ]; then
          log "Container logs (last 50 lines):"
          docker logs --tail 50 "$container" 2>&1 || true
          echo ""
          log "Health check log:"
          docker inspect --format='{{range .State.Health.Log}}{{.Output}}{{end}}' "$container" 2>/dev/null | tail -5 || true
          fail "$container is unhealthy after ${elapsed}s"
        fi
        # Before min_wait, treat unhealthy as still starting
        sleep $HEALTH_INTERVAL
        elapsed=$((elapsed + HEALTH_INTERVAL))
        ;;
      *)
        sleep $HEALTH_INTERVAL
        elapsed=$((elapsed + HEALTH_INTERVAL))
        ;;
    esac
  done

  log "Container logs (last 50 lines):"
  docker logs --tail 50 "$container" 2>&1 || true
  fail "$container health check timed out after ${HEALTH_TIMEOUT}s"
}

check_api_http() {
  local elapsed=0
  log "Verifying API HTTP response..."

  while [ $elapsed -lt 30 ]; do
    if curl -sf http://localhost:3000/api/health > /dev/null 2>&1; then
      success "API /api/health returns 200"
      return 0
    fi
    sleep 2
    elapsed=$((elapsed + 2))
  done

  warn "API HTTP check failed (non-fatal, container may still be starting)"
}

# ── Main ────────────────────────────────────
echo ""
echo -e "${BLUE}╔══════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║     MisenHR — Zero-Downtime Deploy      ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════╝${NC}"
echo ""

START_TIME=$(date +%s)

# Step 1: Git pull
if [ "$SKIP_PULL" = false ]; then
  log "Pulling latest code..."
  cd "$PROJECT_DIR"
  git fetch origin main
  git reset --hard origin/main
  success "Code updated to latest main"
else
  warn "Skipping git pull (--skip-pull)"
fi

cd "$COMPOSE_DIR"

# Step 2: Build images (without restarting anything)
SERVICES_TO_BUILD=""
if [ "$DEPLOY_API" = true ]; then SERVICES_TO_BUILD="$SERVICES_TO_BUILD api"; fi
if [ "$DEPLOY_WEB" = true ]; then SERVICES_TO_BUILD="$SERVICES_TO_BUILD web"; fi

log "Building images: $SERVICES_TO_BUILD"
$COMPOSE_CMD build --parallel $SERVICES_TO_BUILD
success "Images built successfully"

# Step 3: Rolling restart — API first
if [ "$DEPLOY_API" = true ]; then
  log "Restarting API container (zero-downtime)..."

  # Tag current image as rollback target
  docker tag misenhr-api:latest misenhr-api:rollback 2>/dev/null || true

  $COMPOSE_CMD up -d --no-deps --force-recreate api
  wait_healthy "api"
  check_api_http
fi

# Step 4: Rolling restart — Web
if [ "$DEPLOY_WEB" = true ]; then
  log "Restarting Web container (zero-downtime)..."

  # Tag current image as rollback target
  docker tag misenhr-web:latest misenhr-web:rollback 2>/dev/null || true

  $COMPOSE_CMD up -d --no-deps --force-recreate web
  wait_healthy "web"
fi

# Step 5: Cleanup old images
log "Cleaning up dangling images..."
docker image prune -f > /dev/null 2>&1
success "Cleanup complete"

# Summary
END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║         ✅ Deploy Successful!            ║${NC}"
echo -e "${GREEN}║         Duration: ${DURATION}s                     ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════╝${NC}"
echo ""

# Show running containers
$COMPOSE_CMD ps
