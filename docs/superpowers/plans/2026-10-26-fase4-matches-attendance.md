# Fase 4 — Partidas + Presença + Convidados Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans.

**Goal:** Criar partidas (REGULAR/BAVI), gerenciar lista de presença com ordem de chegada, incluir convidados (sem login, com “levado por”) e recalcular elegibilidade via financeiro.

**Architecture:** Entities `Season`, `Match`, `Guest`, `Attendance`. Módulo Nest `matches` (+ attendance). DIRETORIA cria partida e gerencia presença; autenticados listam. Convidado só na presença. Lineup/WebSocket fica para a fase seguinte.

**Tech Stack:** NestJS, TypeORM, FinanceService (eligibility), Next.js.

## Global Constraints

- DIRETORIA cria partida/convidados
- Preferência na escolha (só listagem ordenada nesta fase): associados elegíveis por chegada, depois convidados
- npm; WSL

---

### Tasks

1. Entities Season, Match, Guest, Attendance
2. API matches CRUD status
3. API attendance check-in user / add guest / list ordered / refresh eligibility
4. Web `/partidas`, `/partidas/[id]` presença
5. Build verify
