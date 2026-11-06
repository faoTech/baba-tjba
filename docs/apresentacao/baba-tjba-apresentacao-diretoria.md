# App Baba TJBA — Apresentação para Diretoria e Associados

**Baba Amigos do TJBA · Desde 1991 · Praia de Piatã, Salvador-BA**

![Logo Baba TJBA](../assets/logo-baba-tjba.png)

> Documento para apresentar a ideia do aplicativo ao grupo. Linguagem simples, sem detalhes técnicos.

---

## 1. Por que um app?

Hoje o baba vive no WhatsApp, no flyer da semana e na memória de quem organiza. Funciona — mas dá trabalho:

- Confirmar data e horário (e a maré) com cartaz manual
- Controlar quem está com a mensalidade em dia
- Montar a lista de presença e lembrar quem trouxe convidado
- Bater os times azul e amarelo na areia
- Guardar placar, gols, “quem foi bem” e o BaVi do ano
- No fim do ano, votar os melhores e entregar prêmios

**O app não substitui a amizade nem o grupo do WhatsApp.** Ele organiza o que já fazemos, para a diretoria gastar menos tempo com planilha mental e o associado ter tudo em um lugar só — no celular, no sol de Piatã.

Exemplo do que já usamos hoje para anunciar o baba:

![Exemplo de flyer do baba](../assets/flyer-exemplo-baba.jpg)

---

## 2. O que o app resolve

| Situação de hoje | Com o app |
|------------------|-----------|
| Flyer feito na mão toda semana | Banner pronto (imagem + texto) para colar no grupo |
| “Fulano está inadimplente?” | Lista clara; quem não está em dia não entra na escalação |
| Lista de presença no zap | Presença do dia com ordem de chegada e convidados |
| Bate de time “de cabeça” | Escolha no celular, os dois times aparecendo no campo |
| Placar e artilharia espalhados | Histórico de partidas, gols, assistências e notas |
| BaVi e melhores do ano | Registrados na temporada, com votação no app |

---

## 3. Quem usa o quê?

```mermaid
flowchart LR
  subgraph papeis [Quem entra no app]
    Dir[Diretoria]
    Assoc[Associado]
    Socio[Socio_torcedor]
    Gol[Goleiro]
  end

  subgraph fora [Nao entra no app]
    Conv[Convidado]
  end

  Dir --> Tudo[Organiza partida financeiro banner]
  Assoc --> Joga[Joga ve stats e mensalidade]
  Socio --> Acompanha[Acompanha e comunicados]
  Gol --> Meta[Joga sem mensalidade]
  Conv --> Lista[So nome na lista de presenca]
```

### Diretoria

- Cadastra pessoas pelo **número de telefone**
- Cria a partida do sábado (horário, duração, capitães, azul/amarelo)
- Controla mensalidades e vê inadimplentes
- Monta a lista de presença e inclui convidados (“levado por…”)
- Pode bater os times no próprio celular
- Publica comunicados
- Gera o **banner** da semana para o WhatsApp
- Abre a votação dos melhores do ano

### Associado

- Entra com telefone e senha/PIN
- Vê se a mensalidade está em dia
- Aparece na presença e pode ser escolhido (se estiver em dia)
- Pode ser capitão e escolher no bate
- Consulta placares, gols, assistências, notas
- Recebe avisos **dentro do app** (sem notificação barulhenta do celular, por enquanto)
- No fim do ano, vota nos melhores

### Sócio-torcedor

- Acompanha o baba, comunicados e resultados
- Sem o foco de jogar como associado de linha

### Goleiro (parceiro)

- Tem cadastro e aparece nas partidas
- **Não paga mensalidade**
- Continua listado como goleiro do baba

### Convidado

- **Não acessa o app**
- A diretoria coloca o nome na presença do dia
- Obrigatório informar **qual associado levou**
- Entra na escolha **depois** dos associados, se faltar gente

---

## 4. Como funciona o sábado

```mermaid
flowchart TD
  A[Durante a semana: diretoria confirma data e horario] --> B[Gera banner e manda no WhatsApp]
  B --> C[Sabado: lista de presenca por ordem de chegada]
  C --> D[Convidados entram na lista com quem levou]
  D --> E[Capitaes: par ou impar]
  E --> F[No app: escolha time azul e amarelo]
  F --> G[Campo na tela vai preenchendo]
  G --> H[Jogo: placar gols cartoes notas]
  H --> I[Depois: historico e rankings atualizados]
```

### Passo a passo

1. **Na semana** — A diretoria cria a partida (data, hora, duração, quantos em campo — em geral 10 de cada lado + goleiros).
2. **Banner** — O app monta a arte e um texto pronto para o grupo.
3. **Na areia** — Vai entrando quem chegou; a ordem importa.
4. **Mensalidade** — Quem não está em dia aparece, mas **não pode ser escalado** até regularizar (a regra que já usamos no flyer).
5. **Capitães** — Par ou ímpar como sempre; o app guarda quem é capitão de cada cor.
6. **Bate dos times** — No celular (diretoria ou os dois capitães), a lista mostra primeiro os associados por chegada, depois convidados. A tela mostra o campo (formação padrão **4-3-3**; dá para mudar). Todo mundo conectado vê a escolha **ao vivo**.
7. **Reservas** — Também escolhidos conforme a lista do dia.
8. **Durante/após o jogo** — Placar, gols, assistências, cartões e notas ficam registrados.

---

## 5. Financeiro (simples e claro)

- A diretoria marca quem pagou a mensalidade do mês.
- O associado vê o próprio status.
- **Regra de ouro (já conhecida):** associado sem mensalidade em dia **não joga**.
- Goleiros parceiros: **isentos**.
- Convidados: continuam com a taxa do dia (ex.: R$ 15), anotados na presença — sem criar conta no app.

---

## 6. BaVi (Bahia × Vitória)

Algumas vezes no ano o baba vira clássico:

- Quem torce para o **Bahia** de um lado, **Vitória** do outro (cada um informa o time do coração no perfil).
- O placar de cada BaVi entra no app.
- No fim do ano, sabemos qual é o **time grande** vencedor dos BaVis.

Nos outros sábados, o baba segue normal: azul × amarelo, com par ou ímpar e a lista de presença.

---

## 7. Melhores do ano

No fim da temporada:

- Votação no app (melhores jogadores, capitães, etc.)
- Prêmios também pela **artilharia** e pelas **assistências** (números do ano)
- Resultado publicado para o grupo ver

Assim a festa de premiação ganha números e votos guardados — sem planilha perdida.

---

## 8. Comunicados e avisos

- A diretoria publica comunicados oficiais no app.
- Cada um vê avisos **dentro do aplicativo** (ainda sem “push” no celular).
- O WhatsApp continua sendo o ponto de encontro do grupo; o app facilita o que colamos lá (banner e links).

---

## 9. Funciona onde?

- **Celular** (principal — na praia)
- **Tablet**
- **Notebook**

Visual pensado para **sol forte**: cores do escudo (azul e amarelo), letras grandes, contraste alto — no espírito do flyer que já usamos.

Login simples: **número de telefone + senha/PIN**. A diretoria pode criar a pessoa e ajudar se alguém esquecer o PIN.

---

## 10. O que NÃO entra agora

Para não complicar a primeira versão:

- App para outras babas (é só do TJBA)
- SMS ou código por WhatsApp para entrar
- Convidado com login
- Cobrança automática de mensalidade (Pix dentro do app)
- Aviso “popup” no celular fora do app

Podemos evoluir depois, se o grupo pedir.

---

## 11. Benefícios por perfil

**Para a diretoria:** menos retrabalho, regra de mensalidade aplicada de verdade, banner rápido, histórico organizado.

**Para o associado:** transparência (mensalidade, presença, stats), escolha dos times justa e visível, votação de fim de ano fácil.

**Para o grupo:** mesma identidade (azul/amarelo, Piatã, “Futebol é amizade!”), com a organização acompanhando o crescimento do baba desde 1991.

---

## 12. Próximos passos sugeridos

1. Diretoria e associados leem este documento e comentam o que falta ou sobra.
2. Validar juntos a jornada do sábado (presença → bate → jogo).
3. Em seguida, partir para a construção do app em etapas, começando pelo que se usa todo sábado.
4. Testar em um baba real com um grupo piloto antes de liberar para todo mundo.

---

## 13. Em uma frase

> **O App Baba TJBA é a casa digital do nosso baba de Piatã:** presença, times, placar, mensalidade, BaVi e premiação — fácil no celular e pronto para compartilhar no WhatsApp.

---

*Dúvidas e sugestões: falar com a diretoria / responsável pelo projeto.*
