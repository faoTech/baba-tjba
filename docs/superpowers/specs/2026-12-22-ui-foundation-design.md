# Baba TJBA — Fundação UI/UX

**Data:** 2026-12-22  
**Status:** Implementado (fundação)  
**Complementa:** [2026-10-25-baba-tjba-design.md](./2026-10-25-baba-tjba-design.md) §9

---

## 1. Objetivo

Estabelecer base visual e de navegação **mobile-first** e responsiva, com shadcn/ui tematizado, sem migrar todas as telas de domínio na mesma entrega.

---

## 2. Stack UI (fundação)

| Camada | Escolha |
|--------|---------|
| Componentes | shadcn/ui (Base UI) + Tailwind v4 |
| Ícones | lucide-react |
| Tokens | CSS variables em `apps/web/src/app/globals.css` |
| Layout | `AppHeader`, `BottomNav`, `NavSheet` em `src/components/layout/` |

---

## 3. Tokens e tema

Tokens de marca (`--baba-*`) permanecem a fonte de verdade. Variáveis shadcn mapeadas:

| shadcn | Baba |
|--------|------|
| `--background` | `--baba-sand` |
| `--foreground` | `--baba-ink` |
| `--primary` | `--baba-blue` |
| `--accent` | `--baba-yellow` |
| `--card` | `#ffffff` |
| `--muted-foreground` | `#2a4068` (contraste sob sol) |
| `--ring` | `--baba-blue` |

Tipografia: **DM Sans** (`font-sans` / corpo), **Barlow Condensed** (`--font-display` / títulos).

Classe utilitária `.header-surface` (azul sólido `--baba-blue`) para header, login e loading.

---

## 4. Navegação responsiva

Configuração central: [`apps/web/src/lib/nav-config.ts`](../../../apps/web/src/lib/nav-config.ts).

| Viewport | Comportamento |
|----------|----------------|
| &lt; `md` | Header compacto (título, sino, menu); **bottom nav** com 4 rotas `primary`; demais rotas no **Sheet** “Mais”; botão Sair no sheet |
| ≥ `md` | Nav primária + secundária no header; sem bottom nav; Sair no header |

**Rotas primary (bottom nav):** Início, Partidas, Marés, Perfil.

**RBAC:** `Financeiro` só para `UserRole.DIRETORIA`.

Alvos de toque: mínimo **44px** em itens de nav, sino e CTAs do login piloto.

---

## 5. Componentes de página

| Componente | Arquivo | Uso |
|------------|---------|-----|
| `PageHeader` | `src/components/page-header.tsx` | Título + descrição + ações |
| `FeatureCard` | `src/components/feature-card.tsx` | Cards clicáveis (home, widgets) |
| `EmptyState` | `src/components/empty-state.tsx` | Listas vazias |
| `LoadingScreen` | `src/components/loading-screen.tsx` | Carregamento autenticado / branded |

**Piloto migrado:** [`apps/web/src/app/login/page.tsx`](../../../apps/web/src/app/login/page.tsx) (`Card`, `Input`, `Label`, `Button`).

Demais páginas mantêm markup atual; devem migrar usando os primitivos acima em entregas futuras.

---

## 6. Notificações

`NotificationBell` usa `DropdownMenu` shadcn para melhor posicionamento em mobile e desktop.

---

## 7. Critérios de aceite (fundação)

- [x] shadcn instalado e tema Baba aplicado
- [x] Navegação mobile com bottom nav + sheet (sem wrap de links no header)
- [x] Desktop com nav completa no header
- [x] Financeiro oculto para não-diretoria
- [x] Login piloto com componentes shadcn
- [x] `npm run build` em `apps/web` sem erro

---

## 8. Próximos passos (fase 2)

1. Home — `FeatureCard` + maré  
2. Partidas e detalhe — `PageHeader`, `Card`, formulários  
3. Marés — substituir bordas/cards ad hoc  
4. Escalação / jogo — layout amplo e gestos (fora do `max-w-3xl` se necessário)