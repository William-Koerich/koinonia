# Koinonia

Site institucional da igreja + área logada de gestão (membros, ministérios, GCs (Grupos Caseiros), eventos, escala de serviço, cantina, avisos e financeiro).

- **Next.js 16** (App Router, Server Components, Server Actions, Cache Components) com TypeScript estrito
- **Supabase**: Auth, Postgres com Row Level Security, Storage
- **Tailwind CSS 4 + shadcn/ui**, react-hook-form + zod (o mesmo schema valida no navegador e no servidor)
- Interface em pt-BR, datas no fuso `America/Sao_Paulo`, valores em BRL, mobile first

---

## Sumário

1. [Visão geral](#visão-geral)
2. [Estrutura do projeto](#estrutura-do-projeto)
3. [Setup local](#setup-local)
4. [Banco de dados: migrations, seed, tipos e testes](#banco-de-dados)
5. [Criando o primeiro ADMIN](#criando-o-primeiro-admin)
6. [Papéis e permissões](#papéis-e-permissões)
7. [Deploy na Vercel](#deploy-na-vercel)
8. [Personalização](#personalização)
9. [Decisões importantes](#decisões-importantes)

---

## Visão geral

**Site público** — Home, Quem Somos, Pastores, Projetos (com página de detalhe), Eventos, Contribuição (PIX copia e cola + QR Code, dados bancários) e Contato. Pastores, projetos, eventos e dados de contribuição vêm do banco e são editados pela área logada. Tem metadata por página, Open Graph, `sitemap.xml` e `robots.txt`.

**Área logada (`/app`)** — Início (avisos, minhas escalas, próximos eventos, aniversariantes), Meu perfil, Avisos, Eventos, Escala, Cantina, Ministérios, GCs, Financeiro (Visão geral, Entradas e Contas a pagar), Usuários e Conteúdo do site. O menu mostra só o que o papel do usuário permite.

**Cadastro aberto, acesso liberado pela liderança.** Qualquer pessoa cria a própria conta em `/cadastro` e entra sempre como **MEMBRO**. Não há confirmação por e-mail: a conta é criada pelo servidor (chave secreta) já confirmada e a pessoa vai direto para o login. A opção *Confirm email* do Supabase continua ligada porque vale para os outros apps do projeto. ADMIN e PASTOR liberam os demais acessos: o PASTOR marca líderes de ministério (o que promove a LIDER_MINISTERIO automaticamente) e ativa/desativa contas; o ADMIN também define quem é PASTOR ou ADMIN. ADMIN/PASTOR ainda podem criar contas em **Usuários → Novo usuário**. Há recuperação de senha por e-mail.

---

## Estrutura do projeto

```
src/
  app/
    (site)/          páginas públicas
    (auth)/          entrar, cadastro, completar cadastro, recuperar/redefinir senha, conta inativa
    app/             área logada (/app/...) — cada pasta tem page.tsx + actions.ts
    auth/callback/   troca o código do link de e-mail pela sessão
    sitemap.ts, robots.ts, opengraph-image.tsx
  components/
    ui/              shadcn/ui
    forms/           campos reutilizáveis (endereço com ViaCEP, combobox de pessoa, R$, upload…)
    app/, site/, auth/
  config/            textos fixos do site (site.ts, institucional.ts)
  lib/
    supabase/        clients: server (cookies), client (navegador), public (anon, cacheável), admin (chave secreta)
    validation/      schemas zod compartilhados entre client e server
    data/            consultas reutilizadas (site público cacheado, opções de selects)
    auth.ts          sessão/perfil (requireProfile, requireRole)
    actions.ts       checagem de permissão nas Server Actions
  proxy.ts           renova a sessão e protege /app/* (no Next 16, "middleware" virou "proxy")
  types/database.ts  gerado pelo Supabase CLI — não editar
supabase/
  migrations/        migrations versionadas (aplicar em ordem)
  seed.sql           dados iniciais (funções da escala, exemplos)
  tests/permissoes.sql  testes de RLS por papel
  config.toml        configuração do Supabase local (CLI)
```

---

## Setup local

### Pré-requisitos

- Node.js 20+ e npm
- `psql` (cliente do Postgres) — usado para aplicar migrations e rodar os testes
- Um projeto Supabase **ou** Docker, se quiser rodar o Supabase localmente

### 1. Instalar dependências

```bash
npm install
```

### 2. Variáveis de ambiente

```bash
cp .env.example .env.local
```

| Variável | Onde encontrar | Observação |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings → API Keys (`sb_publishable_…`) | Pública, vai para o navegador |
| `SUPABASE_SECRET_KEY` | Project Settings → API Keys (`sb_secret_…`) | **Só no servidor.** Ignora a RLS. Nunca prefixe com `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_SITE_URL` | URL do site | `http://localhost:3000` em dev; domínio em produção |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | `npx web-push generate-vapid-keys` | Chaves das notificações push. A privada é **só do servidor**. Trocar as chaves invalida os aparelhos já inscritos |
| `VAPID_SUBJECT` | URL do site (ou `mailto:`) | Contato enviado aos serviços de push |
| `CRON_SECRET` | um texto aleatório longo | Protege `/api/notificacoes/disparar`. O mesmo valor fica no Vault do Supabase (`koinonia_cron_secret`) |
| `GOOGLE_DRIVE_API_KEY` | Google Cloud Console → APIs e serviços → Credenciais → Criar chave de API (ative a **Google Drive API**) | **Só no servidor.** Lista as fotos das pastas do Acervo. Restrinja a chave à Drive API. Sem ela, os álbuns mostram só o botão para abrir no Drive |
| `DATABASE_URL` | Project Settings → Database → Connection string (Session pooler) | Só para migrations, tipos e testes |

> A chave secreta é usada apenas em `src/lib/supabase/admin.ts`, que importa `server-only` — o build falha se alguém tentar usá-la em um Client Component.

### 3a. Usando um projeto Supabase na nuvem

Aplique as migrations e o seed (veja [Banco de dados](#banco-de-dados)), crie o primeiro ADMIN e rode:

```bash
npm run dev
```

### 3b. Usando o Supabase local (Docker)

```bash
npx supabase start          # sobe Postgres, Auth, Storage e Studio locais
npx supabase status         # mostra a URL e as chaves locais → copie para o .env.local
npx supabase db reset       # recria o banco LOCAL aplicando migrations + seed.sql
npm run dev
```

O Studio local fica em http://127.0.0.1:54323 e os e-mails (recuperação de senha) aparecem no Mailpit em http://127.0.0.1:54324.

> ⚠️ `supabase db reset` apaga o banco. Use **somente** no Supabase local, nunca com `--linked` ou `--db-url` apontando para o projeto na nuvem (que é compartilhado com outros apps).

### Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Build e servidor de produção |
| `npm run lint` | ESLint |
| `npm run typecheck` | Gera os tipos de rota do Next e roda o `tsc` |
| `npm run db:types` | Regenera `src/types/database.ts` a partir do banco em `DATABASE_URL` |
| `npm run db:test` | Roda os testes de permissão (`supabase/tests/permissoes.sql`) |

---

## Banco de dados

### Banco compartilhado e prefixo `koinonia_`

O projeto Supabase de produção é **compartilhado com outros apps** (o schema `public` e o `auth.users` também). Por isso **todo objeto deste projeto usa o prefixo `koinonia_`**: tabelas, enums, funções, triggers, policies e o bucket `koinonia-site`. Os grants das migrations listam as tabelas explicitamente para não afetar as dos outros apps.

### Aplicar migrations

As migrations ficam em `supabase/migrations/` e devem ser aplicadas em ordem. As versões aplicadas ficam registradas em `supabase_migrations.schema_migrations` (o mesmo controle do Supabase CLI).

**Com o Supabase CLI** (aplica só as pendentes):

```bash
set -a && source .env.local && set +a
npx supabase db push --db-url "$DATABASE_URL"
```

**Com `psql`**, uma migration por vez, numa transação:

```bash
psql "$DATABASE_URL" -1 -v ON_ERROR_STOP=1 -f supabase/migrations/<arquivo>.sql
psql "$DATABASE_URL" -c "insert into supabase_migrations.schema_migrations (version, name) values ('<versão>', '<nome>');"
```

Para criar uma nova migration: `npx supabase migration new <nome>`. Depois de aplicar, rode `npm run db:types` e `npm run db:test`.

| Migration | Conteúdo |
|---|---|
| `…0100_schema` | enums, tabelas, constraints e índices |
| `…0200_functions_triggers` | helpers de permissão, triggers de papel/líder, vagas da escala |
| `…0300_rls` | grants, RLS e a view `koinonia_perfis_basicos` |
| `…0400_storage` | bucket público `koinonia-site` e suas policies |
| `…0500_sem_cadastro_publico` | remove o autocadastro (só ADMIN/PASTOR criam usuários) |
| `…0600_buscar_usuario_por_email` | função usada ao criar usuário que já tem login em outro app |
| `…0700_leitura_so_membros_ativos` | dados da área logada só para quem tem perfil Koinonia ativo |
| `…0800_cadastro_publico_como_membro` | volta o cadastro público, sempre como MEMBRO (substitui a 0500) |
| `…0900_ministerio_solicitacoes` | pedidos para participar de ministérios (membro pede, líder/PASTOR/ADMIN aprova) |
| `…1000_projeto_imagens` | galeria de imagens dos projetos (capa em `imagem_path`) |
| `…1100_evento_inscricoes` | inscrições em eventos: pendente → membro avisa pagamento → responsável confirma |
| `…1200_responsavel_ve_inscritos` | responsável pelo evento vê o contato dos inscritos |
| `…1300_evento_pix_e_convidados` | chave PIX por evento (escondida do público) e inscrição de convidados sem conta |
| `…1400_cantina_cardapio_reservas` | cardápio por data de cantina e reservas (quantidade, levar ou comer na igreja) |
| `…1410_cantina_disponibilidade` | total reservado por item, sem expor quem reservou |
| `…1500_avisos` | avisos da igreja (título, mensagem e imagem opcionais; público ou só membros; data de fim) |
| `…1600_financeiro_entradas` | entradas do financeiro (dízimo, oferta, primícias, doação); acesso via `koinonia_pode_financeiro()` |
| `…1700_financeiro_contas_a_pagar` | contas a pagar avulsas e recorrentes (semanal a anual, com fim por data ou nº de vezes) e geração automática |
| `…1800_notificacoes_push` | notificações push: aparelhos inscritos, regras automáticas (escala, avisos, eventos), fila/histórico e funções de disparo |
| `…1810_notificacoes_cron` | pg_cron chama o disparo a cada 5 min (segredo e URL no Vault: `koinonia_cron_secret`, `koinonia_site_url`) |
| `…1900_visitantes` | cadastro de visitantes (nome, celular, data da visita, motivo); acesso via `koinonia_pode_visitantes()` |
| `…1910_visitantes_porta_principal` | quem está escalado hoje numa função com `cadastra_visitantes` (Porta Principal) cadastra e vê os visitantes do dia |
| `…2100_eventos_enums` | novos valores: inscrição `espera` (fila) e entrada `evento` (migração separada: enum novo só vale após o commit) |
| `…2110_eventos_vagas_checkin_pagamento` | vagas e fila de espera com promoção automática, código de check-in por inscrição, confirmação de pagamento pela tesouraria lançando a entrada no financeiro |
| `…2200_papel_tesoureiro` | novo papel `TESOUREIRO` (migração separada: enum novo só vale após o commit) |
| `…2210_financeiro_contas_anexos_auditoria_orcamento` | tesoureiro no financeiro; contas (banco/caixa/aplicação) com saldo inicial, transferências e `koinonia_financeiro_saldos()`; comprovantes (bucket privado `koinonia-financeiro`); auditoria de todas as tabelas do financeiro; orçamento anual por ministério |
| `…2300_cantina_enum` | nova categoria de entrada `cantina` (migração separada: enum novo só vale após o commit) |
| `…2310_cantina_vendas_financeiro` | vendas da cantina (balcão ou pagamento de reserva) somadas numa entrada do financeiro por cantina e forma de pagamento; reserva paga não muda nem some; estoque conta as vendas no balcão |
| `…2400_visitantes_enums` | nova origem de notificação `visitante` (migração separada: enum novo só vale após o commit) |
| `…2410_visitantes_acompanhamento` | acompanhamento de visitantes (situação, responsável, contatos), vínculo com o perfil criado ("tornar membro") e resumo diário para a liderança (`koinonia_visitantes_gerar_resumo()`, horário em `koinonia_notificacao_config`) |
| `…2500_cantina_visitantes` | equipe da cantina vê o nome dos visitantes cadastrados na data da cantina |
| `…2600_cantina_visitantes_confirmados` | equipe marca quais visitantes pegaram a cantina (`koinonia_cantina_confirmar_visitante`) |
| `…2700_eventos_imagem` | imagem opcional do evento (cartaz/arte), no bucket `koinonia-site`, pasta `eventos/`; liberada para o site público |
| `…2800_acesso_financeiro` | acesso ao financeiro por pessoa (`acesso_financeiro`): o papel PASTOR deixa de abrir o financeiro; só ADMIN libera |
| `…2900_acervo` | álbuns do Acervo ligados a pastas do Google Drive (só o ID da pasta); públicos aparecem no site, os demais só para membros |
| `…3000_lideranca` | `koinonia_is_lideranca()`: líderes de ministério gerenciam como pastores, menos financeiro, usuários, marcar líderes e contribuição |
| `…3010_lideranca_gc` | `koinonia_gc_definir()`: a liderança muda o GC de alguém sem editar o resto do perfil |
| `…3100_cantina_venda_avulsa` | venda da cantina sem item do cardápio (descrição + valor), para bebidas e promoções; entra no financeiro como as outras |
| `…3200_acervo_registros` | registro de acessos, downloads e aberturas no Drive do acervo (`koinonia_acervo_registrar`, resumo em `koinonia_acervo_resumo`); leitura só da liderança |
| `…3300_evento_ingressos` | cada inscrição leva a quantidade de ingressos da família (inteira, meia e não pagante); o evento pago define até que idade não paga e até que idade paga meia; valor da inscrição gravado em `valor_total` (PIX e financeiro); vagas e fila contam ingressos |
| `…2000_escala_confirmacao_trocas` | escala: confirmação/recusa de cada escalado, indisponibilidades, pedidos de troca (substituto aceita, liderança aprova), ensaio e repertório; lembrete diário pula quem recusou |

### Seed

`supabase/seed.sql` cria as funções da escala (Estacionamento 2, Porta Lateral 1, Porta Principal 2, DataShow 1, Transmissão 1, Câmera 1, Story 1), ministérios, GCs, pastores, projetos e dados de contribuição **de exemplo**. Não cria usuários. Os eventos de exemplo só são criados se já existir um ADMIN (ele vira o responsável), então rode o seed depois de criar o primeiro ADMIN. Ele pode ser executado mais de uma vez sem duplicar dados.

```bash
psql "$DATABASE_URL" -f supabase/seed.sql
```

> ⚠️ Os dados PIX do seed são fictícios — o CNPJ `00.000.000/0001-91` pertence ao Banco do Brasil. Troque em **Conteúdo do site → Contribuição** antes de publicar.

### Tipos do TypeScript

```bash
npm run db:types
```

Como o schema é compartilhado, o arquivo também traz os tipos das tabelas dos outros apps; isso é esperado.

### Testes de permissão

```bash
npm run db:test
```

Simula cada papel (visitante, conta de outro app, membro, inativo, pastor, líder, admin) e verifica o que cada um pode ler e alterar, além das regras dos triggers. Tudo roda numa transação com `ROLLBACK` — **nada é gravado**. Precisa de um ADMIN e de duas contas no `auth.users` sem perfil Koinonia.

---

## Criando o primeiro ADMIN

Toda conta criada pelo site entra como MEMBRO, então o primeiro administrador é promovido direto no banco:

1. **Crie sua conta** em `/cadastro` (ou, se já tiver login em outro app do mesmo projeto, entre em `/entrar` e complete o cadastro).
2. **Promova a ADMIN** no *SQL Editor*:

```sql
update public.koinonia_profiles set role = 'ADMIN'
where email = 'admin@suaigreja.com.br';
```

3. Entre de novo. A partir daí, os acessos dos demais são liberados pela área logada.

> Pelo SQL Editor (sem usuário logado) os triggers permitem definir o papel livremente. Dentro do app, só um ADMIN altera papéis, e nunca o próprio.

---

## Papéis e permissões

As permissões são garantidas por **RLS e triggers no banco**. A interface só esconde o que o usuário não pode fazer, e as Server Actions checam a permissão antes de ir ao banco para dar mensagens amigáveis.

| Ação | ADMIN | PASTOR | LÍDER MIN. | MEMBRO |
|---|---|---|---|---|
| Alterar papel de usuários | ✅ | ❌ | ❌ | ❌ |
| Liberar o acesso ao financeiro para alguém | ✅ | ❌ | ❌ | ❌ |
| Criar usuários | ✅ | ✅ (só Membro) | ❌ | ❌ |
| Ver/editar usuários, ativar/desativar | ✅ | ✅ (não desativa ADMIN) | ver membros dos seus ministérios | só o próprio perfil |
| CRUD eventos | ✅ | ✅ | ✅ | ver |
| Inscrever-se em eventos (com os ingressos da família) | ✅ | ✅ | ✅ | ✅ (respeita o público do evento) |
| Confirmar/recusar inscrições | ✅ | ✅ | ✅ (em evento pago, só recusa) | se for o responsável pelo evento (em evento pago, só recusa) |
| Confirmar pagamento de inscrição (lança no financeiro) | ✅ | com acesso ao financeiro | com acesso ao financeiro | com acesso ao financeiro |
| Financeiro inteiro (entradas, contas, caixa, orçamento, relatório, histórico) | ✅ | com acesso ao financeiro | com acesso ao financeiro | com acesso ao financeiro (o papel **Tesoureiro** sempre tem) |
| Check-in e lista de presença do evento | ✅ | ✅ | ✅ | se for o responsável pelo evento |
| CRUD ministérios | ✅ | ✅ | ✅ | ver |
| Vincular membros a ministério / aprovar pedidos | ✅ | ✅ | em qualquer ministério, só membros comuns | ❌ (pode **pedir para participar**) |
| Marcar líder de ministério | ✅ | ✅ | ❌ | ❌ |
| CRUD GCs / colocar pessoas em GCs | ✅ | ✅ | ✅ (pela função `koinonia_gc_definir`) | ver e escolher o seu |
| Montar escalas (colocar membros) e escalas da cantina | ✅ | ✅ | ✅ | ver (destaca onde está escalado) |
| Confirmar/recusar a própria escala, marcar indisponibilidade, pedir troca | ✅ | ✅ | ✅ | ✅ |
| Aprovar trocas, ver respostas e indisponibilidades de todos | ✅ | ✅ | ✅ | ❌ |
| Cardápio da cantina | ✅ | ✅ | ✅ | se o GC/ministério dele estiver escalado |
| Reservar na cantina | ✅ | ✅ | ✅ | ✅ |
| Registrar vendas e pagamentos da cantina | ✅ | ✅ | ✅ (até 7 dias depois da data) | se o GC/ministério dele estiver escalado (até 7 dias depois); o **Tesoureiro** a qualquer momento |
| Ver avisos | ✅ (inclusive encerrados) | ✅ (inclusive encerrados) | ✅ (inclusive encerrados) | vigentes |
| Publicar avisos | ✅ | ✅ | ✅ | ❌ |
| Enviar notificações e definir as regras | ✅ | ✅ | ✅ | ❌ |
| Visitantes (histórico completo) | ✅ | ✅ | ✅ | ❌ |
| Visitantes do dia (cadastrar/ver) | ✅ | ✅ | ✅ | se escalado hoje na Porta Principal |
| Definir responsável e situação do visitante | ✅ | ✅ | ✅ | ❌ |
| Tornar membro (criar o acesso do visitante) | ✅ | ✅ | ❌ | ❌ |
| Ver visitante e registrar contatos | ✅ | ✅ | ✅ | se for o responsável pelo acompanhamento |
| Receber notificações (ativar no aparelho) | ✅ | ✅ | ✅ | ✅ |
| Conteúdo do site (pastores, projetos) | ✅ | ✅ | ✅ | ❌ |
| Dados de contribuição do site (PIX, conta) | ✅ | ✅ | ❌ | ❌ |
| Ver o Acervo (fotos) | ✅ | ✅ | ✅ | ✅ (os álbuns marcados como públicos também aparecem no site) |
| Criar e editar álbuns do Acervo | ✅ | ✅ | ✅ | ❌ |

Regras automáticas:

- **Liderança**: LIDER_MINISTERIO gerencia como o PASTOR (`koinonia_is_lideranca()` no banco, `ROLES_LIDERANCA` em `src/lib/permissions.ts`), menos financeiro, usuários (dados, papéis, ativar/desativar, tornar membro), marcar líderes e os dados de contribuição. Os avisos automáticos da liderança (recusas de escala, resumo de visitantes) continuam indo só para ADMIN/PASTOR.
- **LIDER_MINISTERIO é derivado**: marcar alguém como líder de um ministério promove a pessoa de MEMBRO para LIDER_MINISTERIO; deixar de liderar todos volta para MEMBRO. ADMIN e PASTOR nunca são rebaixados.
- Ninguém altera o próprio papel nem desativa a si mesmo.
- **Acesso ao financeiro**: administradores e o papel **Tesoureiro** sempre têm. Os demais (por exemplo, o pastor que é tesoureiro) só com a chave *Acesso ao financeiro* ligada pelo administrador em **Usuários** (coluna `koinonia_profiles.acesso_financeiro`; ninguém muda o próprio). O papel Pastor sozinho não abre o financeiro. As notificações do financeiro vão para quem tem acesso.
- **Usuário inativo** não entra em `/app`, não pode ser escalado e não lê dados da área logada.
- **Escala**: a mesma pessoa não pode ter duas funções na mesma escala, e o número de vagas da função não pode ser excedido. Estar em duas escalas no mesmo dia é permitido, com aviso.
  - **Confirmação**: quem é escalado começa como *aguardando* e confirma ou recusa (com motivo) pelo app: em **Escala → Suas próximas escalas**, na página da escala ou no Início. A recusa avisa ADMIN/PASTOR por push. Na página da escala a liderança vê confirmados, sem resposta e quem não pode (com o motivo) e tem o botão *Lembrar quem não respondeu* (um push por pessoa por dia). Trocar a pessoa de uma vaga volta a resposta para *aguardando*.
  - **Indisponibilidade**: em **Escala → Minha disponibilidade** o membro marca um dia ou um período (até 120 dias) em que não pode servir. Ao escolher pessoas para uma vaga, quem está indisponível aparece em vermelho no seletor, e escalar mesmo assim mostra um alerta. ADMIN/PASTOR veem as indisponibilidades da equipe na mesma tela.
  - **Trocas**: quem está escalado escolhe um substituto entre os que já serviram naquela função (e não estão na escala nem indisponíveis). O substituto aceita ou recusa, e depois ADMIN/PASTOR aprovam: só então a vaga muda de dono, já confirmada. Cada etapa notifica os envolvidos. Tudo passa por funções `koinonia_escala_troca_*` (security definer); o membro não altera as tabelas diretamente.
  - **Ensaio**: a escala pode ter data/hora e local do ensaio e o repertório (uma música por linha, com link opcional), visíveis para todos.
- **Cantina**: uma escala por data, com GC, ministério ou os dois. A equipe escalada (participantes do GC e membros do ministério), PASTOR e ADMIN montam o cardápio (preço e estoque opcionais) e veem as reservas com totais por item. Qualquer membro reserva: quantidade e se vai levar para casa ou comer na igreja. Reservas valem até o dia da cantina e respeitam o estoque. No dia, a equipe registra o que recebeu (PIX, dinheiro ou cartão): o pagamento de cada reserva ou uma venda no balcão, de um item do cardápio ou **avulsa** (bebida, promoção: descrição livre e valor, sem mexer no estoque). O banco soma as vendas numa entrada do financeiro por forma de pagamento (categoria “Vendas da cantina”, com a data da cantina; dinheiro no caixa, o resto na conta principal), e essa entrada só muda pelas vendas. Desfazer uma venda tira o valor do financeiro. Reserva paga não pode mais ser alterada nem cancelada pelo membro. Os visitantes cadastrados na data da cantina aparecem no fim da lista de reservas da equipe como “Nome (visitante)” (só o nome), com um botão “Pegou a cantina” para marcar quem ficou (só registro: não mexe no estoque nem no financeiro).
- **Acervo**: em **Acervo**, ADMIN e PASTOR criam álbuns (título, data, descrição e o link de uma pasta do Google Drive compartilhada como “qualquer pessoa com o link”). As fotos não passam pelo nosso Storage: o servidor lista a pasta pela API do Drive (`GOOGLE_DRIVE_API_KEY`, `src/lib/drive.ts`) e as imagens vêm do próprio Google, numa galeria com tela cheia. A lista fica em cache por 1h (fotos novas entram sozinhas, ou na hora pelo botão *Atualizar fotos*). Álbuns com *Mostrar no site* aparecem em `/acervo`; os demais só para membros logados. Ao salvar, o app confere se a pasta está mesmo compartilhada. Cada abertura de álbum (uma vez por sessão do navegador), foto baixada (botão *Baixar* na foto ampliada) e abertura no Drive fica registrada com quem estava logado (ou “visitante do site”), sem IP; a liderança vê em **Acervo → Acessos e downloads**.
- **Ingressos de eventos**: toda inscrição informa quantos ingressos são (o membro inscreve a família toda, até 20). No evento pago, quem cadastra define *Não pagante até X anos* e *Meia entrada até Y anos* (opcionais); a inscrição escolhe quantos de cada, e o valor (inteira + meia pela metade) fica gravado nela e é o que aparece no PIX, nas *Pagamentos de eventos* e na entrada do financeiro. Vagas e fila de espera contam ingressos; a fila anda na ordem (a família da vez só passa quando cabem todos os ingressos dela). Inscrição só de não pagantes entra confirmada, sem pagamento. Os ingressos não mudam depois: cancela e inscreve de novo. Um QR Code de check-in vale para a inscrição toda.
- **Avisos**: PASTOR e ADMIN publicam em **Avisos** (título obrigatório; mensagem e imagem opcionais). Aparecem no início da área logada e, se marcados como públicos, na home do site (o mais recente também em destaque na primeira tela). Com "Mostrar até" preenchido, o aviso some sozinho depois desse dia.
- **Visitantes**: em **Visitantes**, ADMIN e PASTOR (e, só no dia, quem está escalado na **Porta Principal**) cadastram quem visitou a igreja (nome, celular/WhatsApp, data da visita e motivo opcional), buscam por nome ou celular e chamam no WhatsApp com uma mensagem de boas-vindas pronta. A equipe da porta só vê os visitantes do dia (para não repetir cadastro) e só corrige os que ela mesma cadastrou; o menu e um atalho no Início aparecem para ela apenas no dia da escala. Que função libera isso é a coluna `koinonia_escala_funcoes.cadastra_visitantes` (marcada na Porta Principal). Para dar acesso total a outros papéis, altere `koinonia_pode_visitantes()` no banco e `ROLES_VISITANTES` em `src/lib/permissions.ts`.
- **Acompanhamento de visitantes**: cada visitante tem uma situação (novo, em contato, frequentando, membro ou sem interesse) e um responsável, escolhido por ADMIN/PASTOR entre os membros ativos. O responsável recebe uma notificação, passa a ver o visitante em **Visitantes → Meus visitantes** e registra cada contato (data, como foi feito e o resultado), já atualizando a situação. Na lista, os filtros mostram quem está sem responsável e cada situação. **Tornar membro** abre o cadastro de usuário com o nome e o celular do visitante; ao criar o acesso, o visitante fica ligado ao perfil e marcado como membro. Em **Notificações → Regras**, o resumo diário (padrão 21h) avisa pastores e administradores, por exemplo “3 visitantes no culto de hoje”, só nos dias com visitante cadastrado.
- **PWA e notificações push**: o site é instalável (`src/app/manifest.ts`, ícones em `public/icons/`, service worker em `public/sw.js`). Cada pessoa ativa as notificações em **Meu perfil** (ou no convite do Início); no iPhone é preciso antes *Adicionar à Tela de Início* (iOS 16.4+). Em **Notificações**, ADMIN e PASTOR enviam mensagens na hora ou agendadas (todos, homens, mulheres, um ministério ou um GC) e veem o histórico; em **Regras automáticas** definem: lembrete diário de escala (a partir de N dias antes, num horário), notificação ao publicar aviso, ao cadastrar evento, lembretes de evento (15, 7 dias antes, no dia... num horário) e na hora em que o evento começa. O disparo: pg_cron → `POST /api/notificacoes/disparar` (a cada 5 min) → `koinonia_notificacoes_gerar_automaticas()` põe na fila o que venceu (a coluna `chave` impede repetição) → envio com `web-push`; aparelhos que desinstalaram (404/410) são removidos. Avisos, eventos novos e "enviar agora" saem na hora via `after()`.
- **Financeiro — visão geral** (`/app/financeiro`): dashboard do mês escolhido com o saldo do mês (entradas − despesas pagas, regime de caixa), saldo do mês passado e do ano, variação contra o mês anterior, o que falta pagar e as vencidas; gráficos dos últimos 12 meses (entradas × despesas e saldo de cada mês, em SVG próprio, sem biblioteca), entradas e despesas por categoria, próximos vencimentos (15 dias) e os 12 meses em tabela. Cores dos gráficos nos tokens `--viz-*` de `globals.css` (validadas para daltonismo nos temas claro e escuro).
- **Financeiro — entradas**: em **Financeiro → Entradas**, quem tem acesso ao financeiro lança o que a igreja recebeu (dízimo, oferta, primícias, doação, inscrição em evento ou outra), com data, valor, forma de recebimento, a conta onde entrou e, opcionalmente, quem contribuiu (membro com conta ou nome livre). A tela mostra o mês com total geral e por categoria (clicar numa categoria filtra a lista). Quem acessa o financeiro é definido por `koinonia_pode_financeiro()` no banco e `podeFinanceiro()` em `src/lib/permissions.ts` (ADMIN, TESOUREIRO ou `acesso_financeiro`).
- **Papel Tesoureiro**: em *Usuários*, o ADMIN pode definir alguém como **Tesoureiro**: um membro comum que acessa todo o financeiro (e confirma pagamentos de inscrição), sem gerenciar escalas, eventos, usuários ou o site.
- **Financeiro — contas e caixa** (`/app/financeiro/contas-e-caixa`): cadastro das contas bancárias, do caixa (dinheiro) e de aplicações, cada uma com o **saldo inicial** numa data (o do extrato). Daí em diante o saldo de cada conta = saldo inicial + entradas − pagamentos ± transferências (`koinonia_financeiro_saldos(até)`). Cada entrada informa onde o dinheiro entrou e cada pagamento de onde saiu (dinheiro sugere o caixa; o resto, a conta principal). **Transferências** registram o dinheiro que muda de conta (ex.: depósito da oferta no banco) sem contar como entrada ou despesa. Lançamentos de antes das contas existirem aparecem com aviso e podem ser atribuídos todos de uma vez. No código a tabela chama `koinonia_financeiro_carteiras`, para não confundir com contas a pagar.
- **Comprovantes**: entradas e contas a pagar aceitam fotos e PDFs (até 10 MB), pelo ícone de clipe. Os arquivos ficam no bucket **privado** `koinonia-financeiro` e só abrem por link temporário (5 min) para quem acessa o financeiro.
- **Histórico (auditoria)**: um trigger em todas as tabelas do financeiro grava em `koinonia_financeiro_auditoria` quem criou, alterou (com o valor antes e depois de cada campo) ou excluiu cada lançamento, conta, transferência, orçamento ou comprovante. Ninguém altera ou apaga esse registro. Em **Financeiro → Histórico** (e no ícone de relógio de cada lançamento). Contas geradas automaticamente pela recorrência não entram, para não poluir.
- **Orçamento** (`/app/financeiro/orcamento`): valor previsto no ano para cada ministério e para as despesas gerais; o realizado vem das contas pagas no ano marcadas com o ministério (campo novo em contas e recorrências). Mostra gasto, a pagar, disponível e o uso de cada ministério com uma marca do "ritmo" do ano; dá para copiar os valores do ano anterior.
- **Relatório em PDF** (`/app/financeiro/relatorio`): prestação de contas de um período (mês passado, trimestre, ano...) para a assembleia e o conselho fiscal — saldos das contas no início e no fim, entradas e despesas por categoria, mês a mês, orçamento previsto × realizado, contas em aberto, lista opcional de despesas pagas e linhas para assinatura. Gerado no servidor com `@react-pdf/renderer` (rota `/app/financeiro/relatorio/pdf`).
- **Financeiro — contas a pagar**: em **Financeiro → Contas a pagar**, contas avulsas ou recorrentes (toda semana, a cada 15 dias, todo mês, a cada 2/3/6 meses ou todo ano), terminando nunca, numa data ou depois de N vezes (parcelas). As contas recorrentes são geradas pela função `koinonia_financeiro_gerar_contas(até)`, chamada ao abrir a tela (sempre até o mês seguinte ou o mês visto, no máximo 5 anos à frente); ela é idempotente graças ao `unique (recorrencia_id, ocorrencia)`. Cada conta pode ser editada, paga (data, valor pago e forma) ou cancelada isoladamente; conta recorrente é cancelada em vez de apagada, para não ser gerada de novo. Editar a recorrência muda as próximas contas em aberto; encerrar remove as que ainda iam vencer. A tela mostra total, a pagar, pago e as vencidas de todos os meses.
- **Inscrições em eventos**: evento gratuito confirma na hora; evento pago fica pendente, o membro vê o PIX com o valor do evento, avisa "já paguei" e o responsável pelo evento (ou PASTOR/ADMIN) confirma. Inscrição confirmada só é cancelada pelo responsável. Cada evento pode ter a própria chave PIX; sem ela, vale a da igreja. O responsável também inscreve outras pessoas — membros com conta ou convidados sem conta (nome e celular). Integração com gateway de pagamento: futura.
  - **Vagas e fila de espera**: o evento pode ter limite de vagas (pendentes e confirmadas ocupam vaga). Lotou, quem se inscreve entra na **fila de espera** e vê a própria posição. Quando alguém cancela, é recusado ou o limite aumenta, o primeiro da fila é chamado automaticamente (confirmado, se gratuito; pendente de pagamento, se pago) e recebe um push. O responsável pode ainda "liberar vaga extra" para alguém da fila, passando do limite.
  - **Check-in**: quem tem inscrição confirmada vê um QR Code (o "ingresso") na página do evento. Em **Check-in** (botão na página do evento) o responsável, PASTOR ou ADMIN abre a câmera e lê os QR Codes; a presença é registrada na hora, com aviso de leitura repetida ou de inscrição não confirmada. O QR é um link: lido pela câmera do próprio celular, abre a tela de check-in já registrando. Convidados sem app são marcados pela lista com busca. A **lista de presença** baixa em CSV (abre no Excel).
  - **Pagamento pela tesouraria**: em evento pago, só quem acessa o financeiro (`koinonia_pode_financeiro()`) confirma ou desfaz o pagamento — o responsável pelo evento acompanha e pode recusar. Ao confirmar, escolhe-se a forma (PIX, dinheiro...) e a entrada é lançada sozinha em **Financeiro → Entradas** (categoria *Inscrição em evento*, data de hoje, valor do evento); desfazer apaga esse lançamento. O "Já paguei" do membro avisa a tesouraria por push, e **Financeiro → Pagamentos de eventos** reúne o que falta conferir de todos os eventos. Inscrições confirmadas antes desta mudança não têm entrada lançada.
- **Colunas visíveis ao público**: o papel `anon` só lê as colunas de `koinonia_eventos` liberadas na migration 1300 (a chave PIX fica de fora). Uma coluna nova que deva aparecer no site precisa de `grant select (coluna) ... to anon`.
- Contas do mesmo `auth.users` que não têm perfil Koinonia (outros apps) são levadas a completar o cadastro (entram como MEMBRO) e, até lá, não leem nenhum dado da área logada.
- **Toda conta criada pelo próprio usuário entra como MEMBRO**, ativa e sem GC — mesmo que alguém chame a API do Supabase direto pedindo outro papel.

Helpers SQL (`security definer`): `koinonia_current_user_role()`, `koinonia_is_admin()`, `koinonia_is_admin_or_pastor()`, `koinonia_is_lider_of(ministerio_id)`, `koinonia_is_lider_of_profile(profile_id)`, `koinonia_is_membro_ativo()`.

---

## Deploy na Vercel

1. Importe o repositório na Vercel (framework detectado: Next.js).
2. Em *Settings → Environment Variables*, cadastre `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SITE_URL` (`https://www.igrejakoinonia.com.br`; sem ela, a produção já usa esse domínio), `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` e `GOOGLE_DRIVE_API_KEY`. `DATABASE_URL` **não** é necessária no deploy.
3. No Supabase, em *Authentication → URL Configuration → Redirect URLs*, adicione `https://www.igrejakoinonia.com.br/**` (e `http://localhost:3000/**` para desenvolvimento). Sem isso o link de recuperação de senha não volta para o site. Os links de e-mail e os QR Codes de check-in usam sempre o domínio oficial (`siteConfig.url`), mesmo quando o site é aberto pelo endereço da Vercel.
   > O *Site URL* do projeto é compartilhado com os outros apps — não altere; use só as Redirect URLs.
4. Aplique as migrations pendentes no banco **antes** de publicar uma versão que dependa delas.
5. Faça o deploy. As imagens do Storage já estão liberadas no `next.config.ts` a partir de `NEXT_PUBLIC_SUPABASE_URL`.

---

## Personalização

| O quê | Onde |
|---|---|
| Nome, horários de culto, endereço, mapa, WhatsApp, e-mail, redes | `src/config/site.ts` |
| História, missão, visão, valores, declaração de fé | `src/config/institucional.ts` |
| Pastores, projetos, PIX e dados bancários | Área logada → **Conteúdo do site** |
| Avisos (home do site e área logada) | Área logada → **Avisos** |
| Funções e vagas da escala | Tabela `koinonia_escala_funcoes` (SQL Editor) |
| Cores e tema | `src/app/globals.css` (variáveis do shadcn/ui; o site público usa o escopo `.site`) |
| Fotos de fundo do site | `public/images/site/` — substitua o arquivo mantendo o nome (mapeadas em `src/lib/imagens.ts`) |
| Agenda da contagem regressiva "Próximo culto" | `cultos` em `src/config/site.ts` |

As fotos de fundo vêm do [Unsplash](https://unsplash.com/license) (uso comercial gratuito, sem atribuição obrigatória). O ideal é trocá-las por fotos reais da igreja. As animações usam a biblioteca `motion` e respeitam a opção "reduzir movimento" do sistema.

---

## Decisões importantes

- **Cadastro público sempre como MEMBRO.** O trigger `koinonia_handle_new_user` cria o perfil no cadastro pelo site (só quando o metadata traz `app: "koinonia"`, já que o `auth.users` é compartilhado), e o trigger `koinonia_profiles_before_insert` força papel MEMBRO, ativo e sem GC em qualquer perfil criado pelo próprio usuário. Isso vale mesmo para quem chamar a API do Supabase diretamente. Atenção: como qualquer pessoa pode criar conta, os dados visíveis a membros (nomes, GCs com endereço, escalas) ficam acessíveis a quem se cadastrar; para restringir, desative a conta em *Usuários*.
- **View `koinonia_perfis_basicos`** (id, nome, gênero, GC de membros ativos): membros só enxergam o próprio perfil, mas precisam ver nomes na escala, no evento e no GC. A view expõe só isso, nunca celular, e-mail ou data de nascimento, e só para membros ativos.
- **Cache do site público**: as páginas públicas usam `'use cache'` com tags (`eventos`, `pastores`, `projetos`, `contribuicao`). As Server Actions da área logada chamam `updateTag` ao salvar, então o site atualiza na hora.
- **Datas**: colunas `date` são exibidas sem conversão de fuso; `timestamptz` são exibidos e editados no horário de Brasília (offset fixo −03:00, sem horário de verão desde 2019).
- **PIX**: o payload "copia e cola" e o QR Code seguem o padrão BR Code do Banco Central (CRC16 validado com o exemplo oficial).
