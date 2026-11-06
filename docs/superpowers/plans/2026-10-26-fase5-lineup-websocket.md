# Fase 5 — Escalação / Bate de Times (WebSocket) Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans.

**Goal:** Bate de times em tempo real (Socket.io): capitães/DIRETORIA escolhem da presença; campo 4-3-3 preenche slots; reservas no banco; sync multi-dispositivo.

**Architecture:** Entity `MatchPlayer`; `LineupService` (regras); `LineupGateway` room `match:{id}` com JWT; REST `GET .../lineup` snapshot. Front: `/partidas/[id]/escalacao` + socket.io-client + pitch SVG/CSS.

**Tech Stack:** `@nestjs/websockets`, `@nestjs/platform-socket.io`, `socket.io`, `socket.io-client`.

## Events

Client→Server: `join_match`, `pick_player`, `unpick_player`, `set_tactic`, `set_turn`  
Server→Client: `lineup_state`, `player_picked`, `tactic_changed`, `error`

## Rules

- Só DIRETORIA (criador) ou capitães escolhem
- Preferência: associados elegíveis por chegada → convidados
- Alternância de turnos entre times (DIRETORIA pode escolher qualquer)
- Tática default `4-3-3` (11 slots: GK + 10)
