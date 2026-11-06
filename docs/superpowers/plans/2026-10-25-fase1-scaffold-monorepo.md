# Fase 1 — Scaffold Monorepo Baba TJBA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Criar o monorepo npm + Turborepo com `apps/api` (NestJS), `apps/web` (Next.js), `packages/shared`, Docker Compose (PostgreSQL) e healthcheck — base pronta para auth e domínio.

**Architecture:** Monorepo modular conforme [spec](../specs/2026-10-25-baba-tjba-design.md). API NestJS com Config, TypeORM (Postgres), Swagger. Web Next.js App Router + Tailwind com tokens azul/amarelo. Shared exporta enums/roles. Ambiente WSL/Ubuntu.

**Tech Stack:** npm workspaces, Turborepo, NestJS, TypeORM, PostgreSQL, Next.js (App Router), Tailwind, Docker Compose.

## Global Constraints

- Package manager: **npm** (não pnpm)
- Role de gestão: **DIRETORIA** (grafia correta)
- Convidado **sem login**
- Spec: `docs/superpowers/specs/2026-10-25-baba-tjba-design.md`
- Comandos: Ubuntu/WSL
- Sem commits a menos que o usuário peça

---

### Task 1: Root do monorepo + Docker

**Files:**
- Create: `package.json`, `turbo.json`, `.gitignore`, `.env.example`, `docker-compose.yml`, `.nvmrc`

- [ ] **Step 1:** Criar `package.json` workspaces (`apps/*`, `packages/*`), scripts `dev`/`build`/`lint` via turbo
- [ ] **Step 2:** Criar `turbo.json` com pipeline `build`, `dev`, `lint`
- [ ] **Step 3:** Criar `.gitignore` (node_modules, .next, dist, .env, coverage)
- [ ] **Step 4:** Criar `docker-compose.yml` com serviço `postgres` (15), porta 5432, volume, healthcheck
- [ ] **Step 5:** Criar `.env.example` com `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, portas web/api
- [ ] **Step 6:** Verificar: `docker compose config` sem erro

### Task 2: packages/shared

**Files:**
- Create: `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/index.ts`, enums

- [ ] **Step 1:** Package `@baba-tjba/shared` com build tsc
- [ ] **Step 2:** Exportar `UserRole` (`DIRETORIA` | `ASSOCIADO` | `SOCIO_TORCEDOR` | `GOLEIRO`), `HeartTeam`, `MatchStatus`, `MatchType`, `TeamColor`, `FeeStatus`
- [ ] **Step 3:** `npm run build -w @baba-tjba/shared` passa

### Task 3: apps/api NestJS

**Files:**
- Create: `apps/api/**` (Nest CLI ou manual)

- [ ] **Step 1:** Scaffold NestJS em `apps/api` (TypeScript)
- [ ] **Step 2:** Dependências: `@nestjs/config`, `@nestjs/typeorm`, `typeorm`, `pg`, `@nestjs/swagger`, `class-validator`, `class-transformer`, `@baba-tjba/shared`
- [ ] **Step 3:** `AppModule` com ConfigModule global + TypeORM async config via env
- [ ] **Step 4:** `HealthController` `GET /health` → `{ status: 'ok' }`
- [ ] **Step 5:** Swagger em `/api/docs`, CORS, ValidationPipe global
- [ ] **Step 6:** Dockerfile.dev opcional; porta 3001
- [ ] **Step 7:** API sobe e `/health` responde 200 com Postgres up

### Task 4: apps/web Next.js

**Files:**
- Create: `apps/web/**`

- [ ] **Step 1:** Scaffold Next.js App Router + TypeScript + Tailwind + ESLint em `apps/web`
- [ ] **Step 2:** Tokens CSS (`--baba-blue`, `--baba-yellow`) e home com logo/marca
- [ ] **Step 3:** Proxy/env `NEXT_PUBLIC_API_URL`
- [ ] **Step 4:** `npm run build -w web` passa

### Task 5: Integração e README

- [ ] **Step 1:** Scripts root funcionando (`npm run build`)
- [ ] **Step 2:** Atualizar `README.md` com comandos reais WSL
- [ ] **Step 3:** Copiar `.env.example` → `.env` local para dev
- [ ] **Step 4:** `docker compose up -d` + build monorepo OK

---

## Fases seguintes (planos separados)

- **Fase 2:** Auth (telefone+PIN, JWT, seed DIRETORIA)
- **Fase 3:** Users + PlayerProfile
- **Fase 4:** Finance + elegibilidade
- **Fase 5:** Matches + Attendance + Guests
- **Fase 6:** Lineup WebSocket
- **Fase 7:** Events, Ratings, rankings
- **Fase 8:** BaVi + Awards
- **Fase 9:** Announcements + Notifications
- **Fase 10:** Banner WhatsApp + polish UI
