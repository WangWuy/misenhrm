# MisenHR

> Human Resource Management Platform

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Web | Next.js 16 + React 19 + SCSS Module + Design System |
| Server | Node.js 20 + Express + TypeScript + Sequelize |
| Database | PostgreSQL 16 |
| Cache | Redis 7 |
| Real-time | Socket.io |
| Auth | JWT (Access + Refresh tokens) |
| Container | Docker + Docker Compose + Nginx |

## Project Structure

```
MisenHR/
├── Web/        # Next.js frontend (port 5300)
├── Server/     # Express API backend (port 3000)
└── deploy/     # Docker + Nginx configs
```

## Quick Start (Docker)

```bash
# 1. Copy environment files
cp .env.example .env
cp Server/.env.example Server/.env
cp Web/.env.example Web/.env

# 2. Start all services (dev mode with hot-reload)
docker compose -f deploy/docker-compose.dev.yml up

# 3. Access
# Web:    http://localhost:5300
# API:    http://localhost:3000
# DB:     localhost:5432
# Redis:  localhost:6379
```

## Local Development (without Docker)

```bash
# Server
cd Server
npm install
npm run dev     # http://localhost:3000

# Web (separate terminal)
cd Web
npm install
npm run dev     # http://localhost:5300
```

## Production Build

```bash
docker compose -f deploy/docker-compose.yml up -d
# Access via Nginx: http://localhost:80
```

## Environment Variables

See `.env.example` files in root, `Server/`, and `Web/` directories.
