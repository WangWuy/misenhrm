# MisenHR — Tech Stack Setup

## Goal

Setup monorepo project structure cho MisenHR gồm **Web** (Next.js) + **Server** (Node/Express) + **Docker** orchestration. Chỉ scaffolding tech stack, chưa implement features.

## Project Type: **WEB + BACKEND**

## Tech Stack

| Layer | Technology | Version | Rationale |
|-------|-----------|---------|-----------|
| **Web Framework** | Next.js (App Router) | 16.x | Same as OvalXanh, latest stable |
| **UI Library** | React | 19.x | Bundled with Next.js 16 |
| **Styling** | Tailwind CSS v4 | 4.1.x | CSS-first config, no SCSS needed |
| **Icons** | Lucide React | latest | Consistent with OvalXanh |
| **State** | Zustand | 5.x | Lightweight, proven in OvalXanh |
| **Data Fetching** | TanStack React Query | 5.x | Caching, mutation, devtools |
| **HTTP Client** | Axios | 1.x | Interceptors, request/response transform |
| **Forms** | React Hook Form + Zod | latest | Validation synchronization |
| **Server Runtime** | Node.js | 20 LTS | Docker base image |
| **Server Framework** | Express | 4.x | Proven, middleware ecosystem |
| **Language** | TypeScript | 5.x | Full-stack type safety |
| **ORM** | Sequelize | 6.x | Same pattern as OvalXanh |
| **Database** | PostgreSQL | 16 | Single DB (not dual like OvalXanh) |
| **Cache** | Redis | 7.x | Session, caching, rate-limiting |
| **Real-time** | Socket.io | 4.x | WebSocket fallback support |
| **Auth** | JWT (jsonwebtoken) | 9.x | Access + Refresh token pattern |
| **Validation** | Zod | 4.x | Shared schemas server/client |
| **Logging** | Winston | 3.x | Structured logging |
| **Security** | Helmet + express-rate-limit | latest | HTTP headers + rate limiting |
| **Testing (Server)** | Jest + Supertest | latest | Unit + Integration |
| **Container** | Docker + Docker Compose | latest | Local dev + production build |
| **Reverse Proxy** | Nginx | alpine | Static assets + API routing |

## File Structure

```
MisenHR/
├── Web/                          # Next.js 16 + Tailwind v4
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── tsconfig.json
│   ├── next.config.ts
│   ├── postcss.config.js
│   ├── eslint.config.mjs
│   ├── public/
│   │   └── favicon.ico
│   └── src/
│       ├── app/
│       │   ├── layout.tsx        # Root layout + providers
│       │   ├── page.tsx          # Landing / dashboard
│       │   └── globals.css       # Tailwind v4 imports + tokens
│       ├── components/           # Shared UI components
│       │   └── ui/               # Base primitives (Button, Input, etc.)
│       ├── config/               # API URLs, app constants
│       ├── hooks/                # Custom React hooks
│       ├── lib/                  # Utilities (axios instance, etc.)
│       ├── providers/            # React context providers
│       ├── services/             # API service functions
│       ├── stores/               # Zustand stores
│       ├── types/                # Shared TypeScript types
│       └── utils/                # Pure utility functions
│
├── Server/                       # Node.js + Express + TypeScript
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── tsconfig.json
│   ├── jest.config.js
│   └── src/
│       ├── server.ts             # Entry point: HTTP + Socket.io bootstrap
│       ├── app.ts                # Express app setup + middleware
│       ├── config/
│       │   ├── database.ts       # Sequelize connection (single PostgreSQL)
│       │   ├── redis.ts          # Redis client
│       │   └── env.ts            # Environment variable validation
│       ├── constants/            # Enums, magic numbers
│       ├── controllers/          # Route handlers
│       ├── middlewares/          # Auth, error handling, validation
│       ├── models/               # Sequelize models
│       ├── repositories/         # Data access layer
│       ├── routes/               # Express router definitions
│       ├── services/             # Business logic
│       ├── socket/               # Socket.io event handlers
│       ├── types/                # TypeScript type declarations
│       ├── utils/                # Helper functions
│       └── validators/           # Zod schemas for request validation
│
├── deploy/                       # Docker + Nginx configs
│   ├── docker-compose.yml        # Production compose
│   ├── docker-compose.dev.yml    # Dev compose (hot-reload, volumes)
│   ├── .env.example              # Docker-level env vars
│   └── nginx/
│       └── default.conf          # Reverse proxy: Web + API routing
│
├── .gitignore                    # Root gitignore
├── .env.example                  # Root env template
└── README.md                     # Project overview + setup guide
```

## Tasks

- [x] **Task 1**: Tạo root project files (`README.md`, `.gitignore`, `.env.example`)
  → Verify: `ls MisenHR/` shows 3 files + 3 directories

- [x] **Task 2**: Scaffold `Server/` — `package.json`, `tsconfig.json`, `jest.config.js`, `.env.example`, `.gitignore`, `.dockerignore`
  → Verify: `cat Server/package.json` shows all dependencies listed in tech stack

- [x] **Task 3**: Tạo `Server/src/` structure — `server.ts`, `app.ts`, `config/` (database, redis, env), empty folders cho controllers/models/routes/services/middlewares/repositories/socket/types/utils/validators/constants
  → Verify: `find Server/src -type f` shows all boilerplate files; `npx tsc --noEmit` passes

- [x] **Task 4**: Scaffold `Web/` — Run `npx -y create-next-app@latest ./` trong Web/ folder, sau đó adjust `package.json` thêm dependencies (zustand, react-query, axios, zod, react-hook-form, lucide-react), setup Tailwind v4 CSS-first config
  → Verify: `cd Web && npm run dev` starts on localhost:5300; `npm run build` passes

- [x] **Task 5**: Tạo `Web/src/` structure — folders cho components/ui, config, hooks, lib, providers, services, stores, types, utils; tạo base `globals.css` với Tailwind v4 imports + design tokens
  → Verify: `find Web/src -type d` shows all directories; app renders with Tailwind working

- [x] **Task 6**: Tạo `Web/Dockerfile` (multi-stage: deps → build → runner) + `Server/Dockerfile` (multi-stage: deps → build → runner)
  → Verify: `docker build -t misenhr-web Web/` và `docker build -t misenhr-api Server/` succeed

- [x] **Task 7**: Tạo `deploy/docker-compose.dev.yml` — services: `web` (port 5300), `api` (port 3000), `postgres` (port 5432), `redis` (port 6379) với volumes cho hot-reload
  → Verify: `docker compose -f deploy/docker-compose.dev.yml up` starts all 4 services

- [x] **Task 8**: Tạo `deploy/docker-compose.yml` (production) + `deploy/nginx/default.conf` (reverse proxy routing `/api` → server, `/` → web)
  → Verify: Config syntax valid; `docker compose -f deploy/docker-compose.yml config` passes

- [x] **Task 9**: `npm install` cả Web/ và Server/, verify clean build
  → Verify: `cd Server && npm run build` + `cd Web && npm run build` both pass with 0 errors

## Agent Assignments

| Task | Agent | Skills |
|------|-------|--------|
| 1 | `backend-specialist` | clean-code |
| 2-3 | `backend-specialist` | nodejs-best-practices, clean-code |
| 4-5 | `frontend-specialist` | react-best-practices, tailwind-patterns |
| 6-8 | `backend-specialist` | deployment-procedures |
| 9 | `backend-specialist` | clean-code |

## Key Differences from OvalXanh

| Aspect | OvalXanh | MisenHR |
|--------|----------|---------|
| Database | Dual PostgreSQL (Catalog + Chat) | Single PostgreSQL |
| Styling | Tailwind v4 + SCSS Modules | Tailwind v4 only |
| Deployment | PM2 + VPS + nginx (manual) | Docker Compose + nginx |
| Client path | `Client/ovalblueez/` | `Web/` (flatter) |
| Services | 4 (API, FileServer, Client, AI) | 2 (API, Web) |

## Done When

- [x] `docker compose -f deploy/docker-compose.dev.yml up` starts all services (web, api, postgres, redis)
- [x] `Web/` builds successfully with Next.js + Tailwind v4
- [x] `Server/` builds successfully with TypeScript, connects to PostgreSQL + Redis
- [x] Project structure matches the file tree above
- [x] All `.env.example` files document required environment variables
