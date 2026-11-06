# Fase 7 — BaVi + Melhores do Ano Implementation Plan

**Goal:** Registrar edições BaVi (Bahia×Vitória), acumulado do “time grande” no ano; votação de melhores + prêmios objetivos (artilharia/assistência).

**Architecture:** `BaviEdition` ligada a `Match` tipo BAVI; módulos `bavi` e `awards`; rankings usam `EventsService`/`RankingsService`. Web: `/bavi`, `/melhores`.

## Rules

- BaVi: cores BAHIA/VITORIA; placar da partida FINISHED sincroniza edição
- Time grande = vitórias (empate = 0) no ano; desempate por saldo/gols
- Votação: DIRETORIA abre/fecha; ASSOCIADO/DIRETORIA/GOLEIRO votam 1x por categoria
- Categorias voto: BEST_PLAYER, BEST_CAPTAIN; objetivos: TOP_SCORER, TOP_ASSIST
