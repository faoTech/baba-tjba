# Fase 3 — PlayerProfile + Financeiro Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans.

**Goal:** Perfil de jogador (até 3 posições + time do coração) e controle de mensalidades com listagem de inadimplentes e checagem de elegibilidade (goleiro isento).

**Architecture:** Entities `PlayerProfile` (1:1 User) e `MembershipFee` (N:1 User). Módulos Nest `players` (ou extensão `users`) e `finance`. Shared schemas Zod. Web: páginas `/perfil` e `/financeiro`.

**Tech Stack:** NestJS, TypeORM, shared Zod, Next.js, RHF.

## Global Constraints

- Role **DIRETORIA**; goleiro **isento** de mensalidade
- Convidado sem login
- npm; WSL

---

### Task 1: PlayerProfile

- Entity: userId unique, positions (simple-array max 3), heartTeam nullable
- `GET/PATCH /users/me/profile` (self)
- `GET/PATCH /users/:id/profile` (DIRETORIA)
- Validar no máximo 3 `PlayerPosition`

### Task 2: Finance

- Entity MembershipFee: userId, year, month, status, paidAt, notes
- Unique (userId, year, month)
- `GET /finance/fees?year=&month=` (DIRETORIA)
- `POST /finance/fees` marcar/criar competência
- `GET /finance/overdue` inadimplentes
- `GET /finance/me` status do associado logado
- `GET /finance/eligibility/:userId` → `{ eligible, reason }` (goleiro always true)

### Task 3: Web

- `/perfil` editar posições + heart team
- `/financeiro` DIRETORIA: lista + marcar pago; ASSOCIADO: próprio status
- Links na home

### Task 4: Verify

- Build shared/api/web
