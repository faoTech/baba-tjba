# Baba TJBA — Spec de Design

**Data:** 2026-10-25  
**Status:** Aprovado para documentação; implementação pendente  
**Produto:** Aplicação fechada de gerenciamento do Baba Amigos do TJBA (Praia de Piatã, Salvador-BA)

![Logo Baba TJBA](../../assets/logo-baba-tjba.png)

---

## 1. Visão

Centralizar o dia a dia do baba de areia (10 de linha): presença, escolha dos times, partidas, financeiro, estatísticas, BaVi, premiações de fim de ano, comunicados e geração de banner para o WhatsApp — em uma app responsiva, legível sob o sol, alinhada à identidade azul/amarelo do grupo.

### 1.1 Objetivos de sucesso

- Diretoria consegue criar a partida da semana, lista de presença, bate de times e banner em minutos.
- Associados veem presença, escalação, placares, stats e status de mensalidade.
- Regra “mensalidade em dia” é aplicada na elegibilidade para jogar.
- Capitães (ou diretoria) escolhem times em tempo real no celular, com campo/tática na tela.
- BaVi e melhores do ano ficam registrados e auditáveis no sistema.

### 1.2 Fora de escopo (v1)

- Whitelabel / multi-tenant para outras babas
- Notificações push (apenas in-app)
- OTP por SMS ou WhatsApp Business API
- Login de convidados (convidado não acessa o sistema)
- Integração automática com tábua de marés
- Pagamento online de mensalidade (controle manual/registro pela diretoria)

---

## 2. Decisões fechadas

| Tema | Decisão |
|------|---------|
| Escopo | Completo (núcleo + financeiro + stats + BaVi + premios + comunicados) |
| Auth | Telefone (E.164 BR) + senha/PIN; JWT access + refresh |
| Sync do bate | WebSocket (Socket.io) em room por `matchId` |
| Banner | PNG gerado no browser + texto formatado com link |
| Package manager | **npm** workspaces + Turborepo |
| Convidado | Entidade de presença; **sem conta / sem login** |
| Perfil de gestão | `DIRETORIA` |

---

## 3. Arquitetura

```mermaid
flowchart TB
  subgraph clients [Clientes]
    Mobile[Celular_Tablet]
    Desktop[Notebook]
  end

  subgraph web [apps/web - Next.js]
    Pages[App_Router_Pages]
    RQ[React_Query]
    RHF[RHF_Zod]
    Zustand[Zustand_UI]
    Canvas[Banner_Canvas_PNG]
    SockC[Socket.io_Client]
  end

  subgraph api [apps/api - NestJS]
    REST[REST_JWT]
    GW[LineupGateway_WS]
    Modules[Dominios]
    ORM[TypeORM]
  end

  subgraph data [Infra]
    PG[(PostgreSQL)]
    Docker[Docker_Compose]
  end

  Mobile --> Pages
  Desktop --> Pages
  Pages --> RQ
  RQ --> REST
  SockC --> GW
  REST --> Modules
  GW --> Modules
  Modules --> ORM
  ORM --> PG
  Docker --> web
  Docker --> api
  Docker --> PG
```

### 3.1 Monorepo

```
tjba/
├── apps/
│   ├── web/          # Next.js App Router, shadcn, React Query, RHF+Zod, Zustand, Socket.io client
│   └── api/          # NestJS, TypeORM, JWT+Passport, Swagger, Socket.io gateway
├── packages/
│   └── shared/       # enums, schemas Zod, tipos compartilhados
├── docs/
├── docker-compose.yml
├── package.json      # npm workspaces
└── turbo.json
```

### 3.2 Módulos NestJS (domínio)

| Módulo | Responsabilidade |
|--------|------------------|
| `auth` | Login telefone+PIN, JWT, refresh, reset de PIN pela diretoria |
| `users` | CRUD de usuários, roles, perfil de jogador |
| `finance` | Mensalidades, inadimplência, elegibilidade |
| `matches` | CRUD de partidas, status, configuração |
| `attendance` | Lista de presença, ordem de chegada, convidados |
| `lineup` | Bate de times, tática, titulares/reservas + gateway WS |
| `events` | Gols, assistências, cartões |
| `ratings` | Notas por jogo e agregação anual |
| `bavi` | Edições BaVi e acumulado do ano |
| `awards` | Votação e premiação de fim de ano |
| `announcements` | Comunicados da diretoria |
| `notifications` | Notificações in-app |
| `banner` | Metadados/payload para geração de banner (imagem no front) |

---

## 4. Papéis (RBAC)

| Role | Acesso ao sistema | Observações |
|------|-------------------|-------------|
| `DIRETORIA` | Sim | Cria partidas, presença, financeiro, comunicados, banners, convidados, reset PIN |
| `ASSOCIADO` | Sim | Presença (quando liberado), perfil, stats, notificações; pode ser capitão |
| `SOCIO_TORCEDOR` | Sim | Acompanha comunicados, partidas, ranking; sem jogar como titular padrão |
| `GOLEIRO` | Sim | Listado nas partidas; **isento de mensalidade** |
| Convidado | **Não** | Só registro na presença (`Guest`), com “levado por” (associado) |

Quem pode **escolher no bate**: diretoria que criou a partida **ou** os capitães da partida.

---

## 5. Modelo de dados

```mermaid
erDiagram
  User ||--o| PlayerProfile : has
  User ||--o{ MembershipFee : pays
  User ||--o{ Notification : receives
  Match ||--o{ Attendance : has
  Match ||--o{ MatchPlayer : lineup
  Match ||--o{ MatchEvent : events
  Match ||--o{ PlayerRating : ratings
  Attendance }o--o| User : member_or_keeper
  Attendance }o--o| Guest : or_guest
  Guest }o--|| User : brought_by
  Match ||--o| BaviEdition : optional
  Season ||--o{ Match : contains
  Season ||--o{ AwardVote : votes
  Season ||--o{ BaviEdition : bavis
  Season ||--o{ SeasonAward : awards
  User ||--o{ AwardVote : casts
  Announcement }o--|| User : authored_by
```

### 5.1 Entidades

- **User** — `phone` único (E.164), `passwordHash`, `role`, `name`, `active`
- **PlayerProfile** — até 3 posições, `heartTeam` (`BAHIA` | `VITORIA`), preferências
- **Guest** — `name`, `broughtByUserId`; sem credenciais
- **MembershipFee** — `year`, `month`, `status` (`PAID` | `PENDING` | `OVERDUE`); goleiro isento
- **Season** — ano civil do baba
- **Match** — `type` (`REGULAR` | `BAVI`), data/hora, duração, qtd em campo (ex.: 10+goleiro), tática default `4-3-3`, `status`, capitães, cores dos times
- **Attendance** — `arrivedAt` / ordem de chegada; `userId` **ou** `guestId`; `eligible` (mensalidade)
- **MatchPlayer** — time (`BLUE`/`YELLOW` ou `BAHIA`/`VITORIA`), titular/reserva, slot tático
- **MatchEvent** — tipo (`GOAL`, `ASSIST`, `YELLOW_CARD`, `RED_CARD`, …), autor, minuto opcional
- **PlayerRating** — nota 1–10 por jogo; nota geral do ano = agregação
- **Announcement** — título, corpo, publicado por diretoria
- **Notification** — in-app, `readAt`
- **AwardVote** / **SeasonAward** — categorias (melhor jogador, capitão, artilharia, assistência, …)
- **BaviEdition** — vínculo com `Match`, placar, contribuição ao placar anual

### 5.2 Status da partida

`DRAFT` → `ATTENDANCE` → `PICKING` → `LIVE` → `FINISHED` (cancelamento: `CANCELLED`)

---

## 6. Regras de negócio

### 6.1 Financeiro e elegibilidade

- Associados e sócios-torcedores (se aplicável à cobrança) possuem mensalidade por competência.
- Goleiros **não pagam** mensalidade, mas entram na lista de goleiros parceiros.
- Associado inadimplente pode constar na presença, porém **não é elegível** para escalação titular/reserva até regularizar.
- Convidados: taxa avulsa (ex.: R$ 15) registrada operacionalmente; não têm login.

### 6.2 Presença e ordem de escolha

1. Diretoria abre lista de presença do dia.
2. Associados/goleiros entram na ordem de chegada.
3. Diretoria pode incluir **convidado** (nome + associado que levou).
4. Na escolha: **associados elegíveis por ordem de chegada** têm preferência; depois **convidados**.
5. Se o time não completa com associados, convidados entram.
6. Reservas seguem a mesma prioridade, conforme tamanho da lista.

### 6.3 Bate de times (REGULAR)

1. Diretoria cria partida: duração, capitães, cor de cada capitão (azul/amarelo), qtd em campo.
2. Capitães definidos (em geral após par ou ímpar fora do app; o app registra o resultado).
3. Em `PICKING`, WebSocket sincroniza escolhas; tática padrão `4-3-3` (capitães podem alterar).
4. Campo visual preenche slots conforme picks; depois reservas.

### 6.4 BaVi

- Pelo menos 3 BaVi/ano: times formados por `heartTeam` (Bahia x Vitória).
- Fora dos BaVi, partidas REGULAR com azul/amarelo.
- Acumulado anual define o “time grande” vencedor dos BaVis.

### 6.5 Stats e premiação

- Artilharia e assistências a partir de `MatchEvent`.
- Nota por jogo → média/agregado da temporada.
- Fim de ano: votação (melhores jogadores, capitães) + prêmios objetivos (artilharia, assistência).

### 6.6 Banner e WhatsApp

- Diretoria gera PNG (estilo flyer) + texto curto com link da partida.
- Compartilhamento manual no grupo (Web Share API / download + copiar texto).

---

## 7. Fluxogramas

### 7.1 Cadastro e login

```mermaid
flowchart TD
  Start([Acesso]) --> HasAccount{Tem conta?}
  HasAccount -->|Nao| DirCreates[DIRETORIA cria usuario com telefone e PIN inicial]
  DirCreates --> FirstLogin[Usuario faz login e pode trocar PIN]
  HasAccount -->|Sim| Login[Telefone + PIN]
  Login --> Valid{Credenciais ok?}
  Valid -->|Nao| Login
  Valid -->|Sim| JWT[Access + Refresh JWT]
  JWT --> App([App autenticado])
  FirstLogin --> JWT
```

### 7.2 Jornada do sábado

```mermaid
flowchart TD
  Create[DIRETORIA cria partida] --> Config[Duracao capitães cores qtd campo]
  Config --> Att[Lista de presenca ordem de chegada]
  Att --> Guests[Inclui convidados se houver]
  Guests --> Eligible[Calcula elegibilidade mensalidade]
  Eligible --> PickStart[Status PICKING + room WebSocket]
  PickStart --> Draft[Capitães ou DIRETORIA escolhem]
  Draft --> Field[Campo 4-3-3 preenche slots]
  Field --> Bench[Escolha de reservas]
  Bench --> Live[Status LIVE]
  Live --> Events[Gols assistências cartões notas]
  Events --> Done[Status FINISHED + stats]
  Done --> Share[Banner ou texto para WhatsApp]
```

### 7.3 Elegibilidade na escalação

```mermaid
flowchart TD
  Att[Registro na presenca] --> Type{Tipo}
  Type -->|GOLEIRO| OkKeep[Elegivel isento]
  Type -->|ASSOCIADO| Fee{Mensalidade em dia?}
  Fee -->|Sim| OkAssoc[Elegivel]
  Fee -->|Nao| Blocked[Na lista mas nao elegivel]
  Type -->|Guest| OkGuest[Elegivel apos associados]
  OkKeep --> Queue[Fila de escolha]
  OkAssoc --> Queue
  OkGuest --> QueueGuest[Fila convidados]
  Queue --> Prefer[Preferencia associados por chegada]
  Prefer --> Fill[Completar com convidados se faltar]
  QueueGuest --> Fill
```

### 7.4 BaVi e acumulado

```mermaid
flowchart TD
  Season[Season ano] --> BaviMatch[Match type BAVI]
  BaviMatch --> Split[Divide por heartTeam]
  Split --> Play[Jogo Bahia x Vitoria]
  Play --> Edition[BaviEdition com placar]
  Edition --> YearScore[Acumula placar anual]
  YearScore --> Champion[Time grande vencedor no fim do ano]
```

### 7.5 Votação melhores do ano

```mermaid
flowchart TD
  Open[DIRETORIA abre votacao da Season] --> Categories[Categorias: jogador capitao etc]
  Categories --> Vote[Associados elegiveis votam]
  Vote --> Tally[Apuracao]
  Tally --> Obj[Cruza com artilharia e assistencias]
  Obj --> Awards[SeasonAward publicado]
  Awards --> Notify[Notificacoes in-app]
```

### 7.6 Banner WhatsApp

```mermaid
flowchart TD
  MatchReady[Partida com data hora capitaes] --> Form[DIRETORIA abre gerador]
  Form --> Preview[Preview estilo flyer]
  Preview --> PNG[Export PNG no browser]
  Preview --> Text[Texto formatado + link]
  PNG --> WA[Compartilhar no grupo WhatsApp]
  Text --> WA
```

---

## 8. Auth, API e WebSocket

### 8.1 Auth

- Login: `POST /auth/login` `{ phone, password }` → `{ accessToken, refreshToken, user }`
- Refresh: `POST /auth/refresh`
- Reset PIN: `POST /users/:id/reset-password` (só `DIRETORIA`)
- Guards: `JwtAuthGuard` + `RolesGuard`

### 8.2 API de alto nível (REST)

| Área | Exemplos |
|------|----------|
| Users | CRUD, perfil, posições, heart team |
| Finance | listar competências, marcar pago, inadimplentes |
| Matches | criar/atualizar, mudar status, detalhe |
| Attendance | check-in, add guest, reordenar |
| Lineup | estado atual, confirmar escalação final |
| Events | CRUD eventos da partida |
| Ratings | lançar nota |
| Bavi | listar edições, ranking anual |
| Awards | abrir votação, votar, publicar |
| Announcements | CRUD comunicados |
| Notifications | listar, marcar lida |
| Banner | `GET /matches/:id/share-payload` (dados para o front montar PNG/texto) |

Swagger via `@nestjs/swagger` em `/api/docs`.

### 8.3 WebSocket — `LineupGateway`

Room: `match:{matchId}`

| Evento (client→server) | Descrição |
|------------------------|-----------|
| `join_match` | Entra na room (auth JWT) |
| `pick_player` | Capitão/diretoria escolhe jogador → slot/time |
| `unpick_player` | Desfaz escolha |
| `set_tactic` | Altera tática (ex. 4-3-3 → 4-4-2) |
| `set_turn` | Indica de quem é a vez (opcional) |

| Evento (server→client) | Descrição |
|------------------------|-----------|
| `lineup_state` | Snapshot completo |
| `player_picked` | Diff de escolha |
| `tactic_changed` | Nova tática |
| `error` | Violação de regra (inelegível, fora da vez, etc.) |

---

## 9. Front-end e UX

### 9.1 Stack UI

- Next.js (App Router, versão estável mais recente)
- shadcn/ui + Tailwind
- React Query (server state)
- React Hook Form + Zod
- Zustand (estado local de UI / wizard do bate)
- react-hot-toast
- html-to-image (ou similar) para PNG do banner

### 9.2 Identidade visual

Referências: [logo](../../assets/logo-baba-tjba.png) e [flyer](../../assets/flyer-exemplo-baba.jpg)

| Token | Uso |
|-------|-----|
| Azul real (~`#003399`) | Primária, headers, time azul |
| Amarelo ouro (~`#FFD700`) | Destaques, time amarelo, CTAs |
| Branco / off-white | Texto sobre azul; fundos claros |
| Alto contraste | Obrigatório — uso na praia sob sol |

- Mobile-first; touch targets grandes para uso com sol/areia.
- Evitar texto fino cinza claro.
- Motivos: escudo, machadinhas, bola (acentos, não poluição).

### 9.3 Telas principais

- Login (telefone + PIN)
- Home / próximos babas
- Partida (presença, bate, placar ao vivo, histórico)
- Financeiro (diretoria + status do associado)
- Rankings (artilharia, assistência, notas)
- BaVi / temporada
- Comunicados + sino de notificações
- Gerador de banner
- Admin usuários (diretoria)

---

## 10. Infra

- `docker-compose`: serviços `web`, `api`, `postgres`
- Variáveis via `@nestjs/config` / `.env`
- Migrations TypeORM (sem `synchronize` em produção)
- npm workspaces + Turborepo (`build`, `dev`, `lint`)

---

## 11. Critérios de aceite por módulo

| Módulo | Aceite |
|--------|--------|
| Auth | Login por telefone+PIN; JWT; reset pela diretoria |
| Perfis | Roles corretas; goleiro isento; convidado sem login |
| Financeiro | Marcar mensalidade; listar inadimplentes; bloquear elegibilidade |
| Presença | Ordem de chegada; convidado com “levado por” |
| Escalação | Preferência associados→convidados; WS sync; tática 4-3-3 default |
| Partidas | Histórico, placar, eventos, notas |
| BaVi | Divisão por heart team; acumulado anual |
| Premiação | Votação + prêmios objetivos publicados |
| Comunicados | Diretoria publica; todos autenticados leem |
| Notificações | In-app criar/listar/marcar lida |
| Banner | PNG + texto com link compartilháveis |
| Responsivo | Usável em celular, tablet e notebook |

---

## 12. Riscos e mitigações

| Risco | Mitigação |
|-------|-----------|
| Rede instável na praia no bate | Snapshot REST + WS; rejoin recupera estado |
| PIN fraco / compartilhado | Reset diretoria; política mínima de tamanho |
| Escopo grande | Entregar por fatias verticais (auth→partida→financeiro→…) mantendo spec completa |
| Contraste no sol | Tokens de design e QA visual em luz forte |

---

## 13. Próximo passo

Plano de implementação do monorepo (scaffold npm/Turbo, Docker, auth, domínio partida/presença/lineup, demais módulos) após validação da [apresentação para diretoria](../../apresentacao/baba-tjba-apresentacao-diretoria.md), se desejado.
