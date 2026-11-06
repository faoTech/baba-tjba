# Fase 8 — Comunicados + Notificações + Banner WhatsApp

**Goal:** Comunicados da diretoria, notificações in-app e gerador de banner (PNG + texto) para o grupo do WhatsApp.

**Architecture:**
- `Announcement` + `Notification` modules
- Ao publicar comunicado → cria notificação para usuários ativos
- `GET /matches/:id/share-payload` → dados do flyer
- Web: `/comunicados`, sino no header, `/partidas/[id]/banner` com html-to-image
