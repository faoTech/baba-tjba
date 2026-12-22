# Baba TJBA — Fluxo de partida (presença → bate)

**Data:** 2026-12-22  
**Complementa:** [2026-10-25-baba-tjba-design.md](./2026-10-25-baba-tjba-design.md) §7.2

## Jornada

1. **DRAFT** — diretoria cria partida  
2. **ATTENDANCE** — lista por ordem de adição; diretoria em [`/partidas/:id`](../../../apps/web/src/app/partidas/[id]/page.tsx)  
3. **Capitães & moeda** — [`/partidas/:id/capitaes`](../../../apps/web/src/app/partidas/[id]/capitaes/page.tsx): capitães da presença + `POST lineup/coin-toss`  
4. **PICKING** — `POST start-picking`; subfases no `LineupState.phase`:
   - `TACTICS` — cada time confirma tática (`POST lineup/team-tactic`)
   - `DRAFT` — escolha alternada: posição (`slot`) + jogador; `firstPickTeam` da moeda
   - `READY` — diretoria `go-live`
5. **LIVE** — placar/eventos

## Papéis

- **Diretoria:** presença, moeda, proxy no bate (sempre na vez de `currentTurn`), LIVE  
- **Capitão:** confirma tática do seu time; escolhe na sua vez  
- **Demais:** acompanham sem botões de escolha

## Domínio novo (matches)

`first_pick_team`, `coin_toss_*`, `blue_tactic` / `yellow_tactic`, `*_tactic_confirmed_at`

## Encaixe de posição

[`packages/shared/src/position-fit.ts`](../../../packages/shared/src/position-fit.ts) — `positionFitLevel` + labels PT; perfil até 3 posições.

## Infra

Com `TYPEORM_SYNC=false`, aplicar migration manual das colunas novas em `matches`.