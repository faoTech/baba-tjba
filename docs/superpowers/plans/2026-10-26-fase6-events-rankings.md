# Fase 6 — Eventos + Notas + Rankings Implementation Plan

**Goal:** Registrar gols, assistências, cartões e notas por jogo; placar derivado; finalizar partida; rankings da season (artilharia, assistência, média de notas).

**Architecture:** Entities `MatchEvent`, `PlayerRating`. Módulos/services no Nest `matches` (events/ratings) + `GET /rankings`. Web: `/partidas/[id]/jogo` e `/rankings`.

## Rules

- DIRETORIA lança eventos/notas (e finaliza)
- Gol/cartão exige `attendanceId` na escalação
- Assistência opcional ligada ao gol
- Placar = count GOAL por time
- Rankings agregam por `userId` (convidados listados separado ou por nome)
