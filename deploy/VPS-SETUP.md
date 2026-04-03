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
# Tunnel: https://xxx.trycloudflare.com
# Production: https://misenhr.zoiviet.com
API_URL=<your-url>
SOCKET_URL=<your-url>
CORS_ORIGIN=<your-url>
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

## Cloudflare Quick Tunnel (Temporary, No Domain Required)

```bash
# Run in background
nohup cloudflared tunnel --url http://localhost:80 > /tmp/cloudflared.log 2>&1 &

# Get tunnel URL
cat /tmp/cloudflared.log
# Look for: https://xxx-xxx.trycloudflare.com
```

After getting tunnel URL, update `.env` with the tunnel URL and rebuild:

```bash
cd ~/MisenHR/deploy
nano .env
# Update API_URL, SOCKET_URL, CORS_ORIGIN to tunnel URL
docker compose up -d --build
```

**Note:** Quick tunnel URL changes every time you restart cloudflared. Need to rebuild web after URL change because Next.js bakes `NEXT_PUBLIC_*` env vars at build time.

## Update Code

```bash
cd ~/MisenHR
git pull
cd deploy
docker compose up -d --build
```

## Default Login

- **Email:** admin@misenhr.com
- **Password:** Admin@123

## Useful Commands

```bash
# View logs
docker logs misenhr-api --tail 50
docker logs misenhr-web --tail 50
docker logs misenhr-nginx --tail 50

# Restart specific service
docker compose up -d --force-recreate api

# Stop all
docker compose down

# Stop all + remove volumes (WARNING: deletes DB data)
docker compose down -v

# Kill cloudflared tunnel
pkill cloudflared
```

## Architecture

```
Internet → Cloudflare Tunnel → Nginx (:80)
                                  ├─ /api/*      → API (:3000)
                                  ├─ /socket.io/* → API (:3000)
                                  └─ /*          → Web (:5300)

Services:
  - misenhr-nginx    (reverse proxy)
  - misenhr-web      (Next.js frontend)
  - misenhr-api      (Express backend)
  - misenhr-postgres (PostgreSQL 16)
  - misenhr-redis    (Redis 7)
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
