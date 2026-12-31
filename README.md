# Baba TJBA

Aplicação de gerenciamento do **Baba Amigos do TJBA** — futebol de areia (10 de linha) aos sábados na Praia de Piatã, Salvador-BA.

Produto de escopo fechado (não whitelabel): presença, escalação azul/amarelo, partidas, financeiro, stats, BaVi, premiações, comunicados, notificações in-app, banner para WhatsApp e tábua das marés de Piatã/Salvador.

![Logo Baba TJBA](./docs/assets/logo-baba-tjba.png)

## Documentação

| Documento | Público |
|-----------|---------|
| [Apresentação para diretoria/associados](./docs/apresentacao/baba-tjba-apresentacao-diretoria.md) | Não técnico |
| [Spec de design](./docs/superpowers/specs/2026-10-25-baba-tjba-design.md) | Técnico |
| [Plano Fase 1 — Scaffold](./docs/superpowers/plans/2026-10-25-fase1-scaffold-monorepo.md) | Técnico |
| [Índice docs](./docs/README.md) | Todos |

## Status do projeto

**Fase atual:** MVP + tábua das marés (Piatã / Porto de Salvador).  
**Status:** Escopo principal concluído, com consulta de maré alta/baixa para o baba. Próximos passos: polish, testes E2E e deploy.

## Stack

| Camada | Tecnologia |
|--------|------------|
| Monorepo | npm workspaces + Turborepo |
| Front | Next.js 15 (App Router), Tailwind |
| Back | NestJS 11, TypeORM, JWT, Swagger |
| Shared | `@baba-tjba/shared` (enums/roles) |
| DB | PostgreSQL 16 (Docker) |
| Infra | Docker Compose |

## Estrutura

```
tjba/
├── apps/
│   ├── web/       # Next.js — http://localhost:3000
│   └── api/       # NestJS — http://localhost:3001
├── packages/
│   └── shared/    # Tipos e enums compartilhados
├── docs/
├── docker-compose.yml
├── package.json
└── turbo.json
```

## Pré-requisitos (WSL / Ubuntu)

- Node.js 20+ (`node -v`)
- npm 10+ (`npm -v`)
- Docker Engine + Compose, com seu usuário no grupo `docker`:

```bash
sudo usermod -aG docker $USER
# feche e reabra o terminal WSL depois
docker ps
```

## Como rodar

```bash
cd ~/projects/faotech/tjba   # ou o path do repo

# 1) Variáveis de ambiente
cp .env.example .env

# 2) Banco
docker compose up -d

# 3) Dependências (já feito se clonou com node_modules)
npm install

# 4) Build do shared (necessário antes da API na primeira vez)
npm run build:shared

# 5) Dev (API + Web)
npm run dev
# ou separados:
# npm run dev:api
# npm run dev:web
```

| Serviço | URL |
|---------|-----|
| Web | http://localhost:3000 |
| Login | http://localhost:3000/login |
| Perfil | http://localhost:3000/perfil |
| Financeiro | http://localhost:3000/financeiro |
| Partidas | http://localhost:3000/partidas |
| Marés | http://localhost:3000/mares |
| API Health | http://localhost:3001/api/health |
| Swagger | http://localhost:3001/api/docs |

### Seed DIRETORIA

A API cria só o usuário de diretoria padrão, se ainda não existir. Associados e goleiros não são gerados automaticamente.

Após a primeira subida da API com Postgres:

| Campo | Valor padrão |
|-------|----------------|
| Telefone | `71999990000` |
| PIN | `1234` |

Definidos em `.env` (`SEED_DIRETORIA_*`). Troque em produção.

### Seed de perfis (dev)

Preenche apelido, posições, time do coração e aniversário de todos os usuários. Dados já preenchidos são mantidos.

```bash
npm run seed:profiles
```

### Auth API

```bash
# Login
curl -s -X POST http://localhost:3001/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"71999990000","password":"1234"}'

# Me (substitua TOKEN)
curl -s http://localhost:3001/api/auth/me -H "Authorization: Bearer TOKEN"
```

## Deploy (Vercel + Neon)

O repositório sobe como um projeto Vercel com dois serviços: `web` (Next.js) e `api` (NestJS). O banco fica no Neon.

A integração Neon em Storage já injeta `DATABASE_URL` (pooled, com SSL). A API usa TypeORM com o driver `pg`; o guia de Next.js Server Actions e `@neondatabase/serverless` não se aplica.

No projeto da Vercel, confirme:

| Variável | Valor |
|----------|--------|
| `NEXT_PUBLIC_API_URL` | `/api` |
| `DATABASE_URL` | URL pooled do Neon (`-pooler`, `sslmode=require`). Não use `localhost` |
| `CORS_ORIGIN` | `https://baba-tjba.vercel.app` |
| `JWT_SECRET` / `JWT_REFRESH_SECRET` | segredos fortes; sem eles a API não sobe |
| `TYPEORM_SYNC` | `true` só no primeiro boot, depois `false` |
| `SEED_ENABLED` | `true` só para criar a diretoria inicial |

Depois de alterar `NEXT_PUBLIC_API_URL`, faça um redeploy: essa variável entra no bundle do Next.js.

A API responde em `/api/*`. O Socket.io do bate usa `/api/socket.io`.

## Papéis

- **DIRETORIA** — organiza partidas, financeiro, presença, banners, comunicados
- **ASSOCIADO** — joga, stats, mensalidade
- **SOCIO_TORCEDOR** — acompanha
- **GOLEIRO** — joga; isento de mensalidade
- **Convidado** — sem login; só na lista de presença (com “levado por”)

## Decisões principais

- Auth: telefone + senha/PIN (sem SMS) — Fase 2
- Bate de times: WebSocket — fases seguintes
- Banner: PNG + texto com link
- UI: identidade azul/amarelo, alto contraste para uso na praia

## Licença / uso

Uso interno do Baba Amigos do TJBA.
