# MisenHR — VPS Deployment Guide

## Infrastructure

- **Proxmox Host:** `192.168.1.54` (mini PC, ZTE F6600P router FPT)
- **VM:** `misen-hr` (ID 101), Ubuntu, IP LAN `192.168.1.145`
- **User:** `wuy`

## SSH Access

```bash
ssh wuy@192.168.1.145
```

## Initial VM Setup

### 1. Install Docker

```bash
sudo apt update && sudo apt install -y docker.io docker-compose-v2
sudo usermod -aG docker wuy
# Logout & login lại để có quyền docker
```

### 2. Install Cloudflare Tunnel

```bash
curl -L --output cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
sudo dpkg -i cloudflared.deb
```

### 3. Add SSH Key to GitHub

```bash
ssh-keygen -t ed25519 -C "your-email@example.com"
cat ~/.ssh/id_ed25519.pub
# Copy output → GitHub Settings → SSH and GPG keys → New SSH key
```

### 4. Clone Project

```bash
cd ~
git clone git@github.com:WangWuy/misenhrm.git MisenHR
```

## Deploy

### 1. Create .env

```bash
cd ~/MisenHR/deploy
cp .env.example .env
nano .env
```

Content:

```env
# PostgreSQL
POSTGRES_DB=misenhr
POSTGRES_USER=misenhr_user
POSTGRES_PASSWORD=<strong-password>

# JWT (generate with: openssl rand -hex 32)
JWT_SECRET=<random-string>
JWT_REFRESH_SECRET=<random-string>

# URLs
# LAN: http://192.168.1.145
# Production: https://misenhr.io.vn
API_URL=https://misenhr.io.vn
SOCKET_URL=https://misenhr.io.vn
CORS_ORIGIN=https://misenhr.io.vn
```

### 2. Build & Run

```bash
cd ~/MisenHR/deploy
docker compose up -d --build
```

### 3. Verify

```bash
docker ps                              # All containers running
docker logs misenhr-api --tail 20      # API logs OK
curl -I http://localhost                # Nginx responding
```

## Cloudflare Named Tunnel (Production)

**Domain:** `misenhr.io.vn` (DNS on Cloudflare)
**Tunnel ID:** `8eb760a4-b6b2-4902-be01-b8fb26287b94`

Tunnel chạy như systemd service, auto-start khi VPS khởi động.

### Config

File: `/etc/cloudflared/config.yml`

```yaml
tunnel: 8eb760a4-b6b2-4902-be01-b8fb26287b94
credentials-file: /etc/cloudflared/8eb760a4-b6b2-4902-be01-b8fb26287b94.json

ingress:
  - hostname: misenhr.io.vn
    service: http://localhost:80
  - hostname: www.misenhr.io.vn
    service: http://localhost:80
  - hostname: app.misenhr.io.vn
    service: http://localhost:80
  - service: http_status:404
```

### Quản lý Tunnel

```bash
# Status
sudo systemctl status cloudflared

# Restart
sudo systemctl restart cloudflared

# Logs
sudo journalctl -u cloudflared -f

# Tunnel info
cloudflared tunnel info misenhr
```

### Thêm subdomain mới

```bash
# 1. Thêm DNS route
cloudflared tunnel route dns misenhr <subdomain>.misenhr.io.vn

# 2. Thêm hostname vào /etc/cloudflared/config.yml
# 3. Restart: sudo systemctl restart cloudflared
```

**Note:** `NEXT_PUBLIC_*` env vars are baked at build time → must rebuild web container when URLs change.

## Auto Deploy (CI/CD)

### GitHub Actions (Tự động khi push to main)

Khi push code lên `main` branch (thay đổi `Server/` hoặc `Web/`), GitHub Actions tự động deploy.

**Yêu cầu:** Self-hosted GitHub Actions Runner trên VPS (vì VPS trong LAN).

#### Setup Runner (1 lần duy nhất)

```bash
# 1. Tạo thư mục runner
mkdir ~/actions-runner && cd ~/actions-runner

# 2. Download runner (check latest version: https://github.com/actions/runner/releases)
curl -o actions-runner-linux-x64.tar.gz -L https://github.com/actions/runner/releases/latest/download/actions-runner-linux-x64-2.321.0.tar.gz
tar xzf ./actions-runner-linux-x64.tar.gz

# 3. Configure (lấy token từ: GitHub repo → Settings → Actions → Runners → New self-hosted runner)
./config.sh --url https://github.com/WangWuy/misenhrm --token <RUNNER_TOKEN>

# 4. Install as service (auto-start on boot)
sudo ./svc.sh install
sudo ./svc.sh start

# 5. Verify
sudo ./svc.sh status
```

Runner sẽ hiển thị "Online" tại: GitHub repo → Settings → Actions → Runners.

### Quick Deploy từ Mac (1 lệnh)

```bash
# Deploy all (auto commit + push + build + restart)
cd ~/MyProject/MisenHR
./deploy/deploy.sh

# Deploy với custom commit message
./deploy/deploy.sh -m "fix attendance sync"

# Deploy chỉ API (không rebuild web)
./deploy/deploy.sh --api-only

# Deploy chỉ Web
./deploy/deploy.sh --web-only

# Deploy từ code đã push (không commit/push lại)
./deploy/deploy.sh --skip-push
```

**Yêu cầu:** Phải cùng mạng LAN với VPS (hoặc VPN).

### Manual Deploy trên VPS (fallback)

```bash
cd ~/MisenHR/deploy
bash deploy-vps.sh              # Pull + build + zero-downtime restart
bash deploy-vps.sh --api-only   # Chỉ deploy API
bash deploy-vps.sh --web-only   # Chỉ deploy Web
bash deploy-vps.sh --skip-pull  # Không git pull (đã pull rồi)
```

### Emergency Rollback

```bash
cd ~/MisenHR/deploy
bash rollback.sh          # Rollback cả API + Web
bash rollback.sh --api    # Rollback chỉ API
bash rollback.sh --web    # Rollback chỉ Web
```

Rollback sử dụng Docker image tag `:rollback` (được save tự động mỗi lần deploy). Nếu không có image rollback, sẽ dùng `git checkout HEAD~1` + rebuild.

## Zero-Downtime Deploy Flow

```
1. git pull (code mới)
2. docker compose build api web (build images, KHÔNG restart)
3. docker compose up -d --no-deps api (restart API only)
4. Wait health check: /api/health → 200 ✅
5. docker compose up -d --no-deps web (restart Web only)
6. Wait health check: http://localhost:5300 → 200 ✅
7. Nginx vẫn chạy suốt → ✅ ZERO DOWNTIME
```

## Useful Commands

```bash
# View logs
docker logs misenhr-api --tail 50
docker logs misenhr-web --tail 50
docker logs misenhr-nginx --tail 50

# Restart specific service
docker compose -f ~/MisenHR/deploy/docker-compose.yml up -d --force-recreate api

# Check health status
docker inspect --format='{{.State.Health.Status}}' misenhr-api
docker inspect --format='{{.State.Health.Status}}' misenhr-web

# Stop all
cd ~/MisenHR/deploy && docker compose down

# Stop all + remove volumes (WARNING: deletes DB data)
cd ~/MisenHR/deploy && docker compose down -v

# Kill cloudflared tunnel
pkill cloudflared

# Check GitHub Runner status
sudo ~/actions-runner/svc.sh status
```

## Architecture

```
Internet → misenhr.io.vn (Cloudflare DNS)
         → Cloudflare Tunnel (Named: misenhr)
         → Nginx (:80)
              ├─ /api/*      → API (:3000)
              ├─ /socket.io/* → API (:3000)
              └─ /*          → Web (:5300)

Services:
  - misenhr-nginx    (reverse proxy)
  - misenhr-web      (Next.js frontend)
  - misenhr-api      (Express backend)
  - misenhr-postgres (PostgreSQL 16)
  - misenhr-redis    (Redis 7)
  - cloudflared      (systemd service, auto-start)
```

## Attendance Device (Máy chấm công)

VPS trên cloud **không thể kết nối trực tiếp** tới máy chấm công ZKTeco qua IP LAN (192.168.1.x). Hệ thống sử dụng **YunAtt Cloud** làm bridge để lấy data chấm công.

### Setup YunAtt Cloud

1. Đảm bảo máy chấm công đã được kết nối với YunAtt Cloud (https://global.yunatt.com)
2. Thêm biến môi trường vào `.env`:

```env
YUNATT_BASE_URL=https://global.yunatt.com
YUNATT_EMAIL=your-yunatt-email
YUNATT_PASSWORD=your-yunatt-password
```

3. Rebuild API container:

```bash
cd ~/MisenHR/deploy
docker compose up -d --build api
```

4. Kiểm tra kết nối:

```bash
# Xem log sync
docker logs misenhr-api --tail 50 | grep -i yunatt

# Hoặc gọi API kiểm tra
curl http://localhost:3000/api/attendance/cloud-status
```

### Lưu ý

- Data chấm công được sync tự động mỗi 5 phút qua YunAtt Cloud
- Direct TCP connection (port 4370) chỉ hoạt động khi server cùng mạng LAN với máy chấm công
- Cloud-synced devices được tạo tự động với `ipAddress=0.0.0.0`, không cần đăng ký thủ công

## Known Issues

- FPT blocks inbound port 80/443 → must use Cloudflare Tunnel instead of port forwarding
- `NEXT_PUBLIC_*` env vars are baked at build time → must rebuild web container when URLs change
- Quick tunnel URL is temporary → for production, setup Cloudflare Tunnel with custom domain
