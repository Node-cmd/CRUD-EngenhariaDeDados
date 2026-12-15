# CRUD Engenharia de Dados — Universidade

Trabalho prático da disciplina de Engenharia de Dados: uma aplicação Node.js/Express que implementa **CRUD sobre PostgreSQL (AWS RDS) e MongoDB** para o mesmo domínio de dados universitário, além do **mapeamento completo do esquema relacional para o MongoDB** e da **integração de dados em um esquema estrela** via pipelines do Apache Hop.

O trabalho foi dividido em três partes, e a organização do repositório segue exatamente essa divisão — veja [Estrutura do repositório](#estrutura-do-repositório).

## Membros do grupo
- Edno Bezerra Nascimento Junior
- Esdras Marques Silva Gois
- Ian Marcel Santos Santana

---
## Sumário

- [Visão geral](#visão-geral)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Parte 1 — CRUD Relacional (PostgreSQL / AWS RDS)](#parte-1--crud-relacional-postgresql--aws-rds)
- [Parte 2 — CRUD NoSQL (MongoDB)](#parte-2--crud-nosql-mongodb)
- [Parte 3 — Integração de Dados (Esquema Estrela + ETL)](#parte-3--integração-de-dados-esquema-estrela--etl)
- [Tecnologias utilizadas](#tecnologias-utilizadas)
- [Pré-requisitos](#pré-requisitos)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Instalação e execução](#instalação-e-execução)
- [Execução com Docker](#execução-com-docker)
- [Como usar a aplicação](#como-usar-a-aplicação)
- [Reset automático (modo vitrine)](#reset-automático-modo-vitrine)
- [API — endpoints disponíveis](#api--endpoints-disponíveis)

## Visão geral

A aplicação é um servidor Express (`Src/server.js`) que serve tanto a API REST quanto a interface web estática (`Src/public/`).

- As credenciais e endereços dos bancos são configurados exclusivamente por **variáveis de ambiente** (`.env`).
- Os dois bancos operam de forma independente por meio de **controllers e rotas separados**: `/api/postgres/...` e `/api/mongo/...`.
- A interface é dividida em duas páginas HTML:
  - `index.html` (`selecao.js`): apenas seleção do banco de dados a gerenciar.
  - `dashboard.html` (`app.js`): painel CRUD de **usuário, curso, estudante e vínculo** sobre o banco escolhido via query string (`?db=postgres` ou `?db=mongo`).
- Na primeira conexão, se o banco estiver vazio, o esquema e os dados de exemplo são criados automaticamente. Um scheduler reseta ambos os bancos diariamente às **00:05**.

## Estrutura do repositório

```
CRUD-EngenhariaDeDados/
├── Dockerfile
├── docker-compose.yml
├── .dockerignore
├── .env.example
├── Src/
│   ├── server.js                  # Servidor Express: middlewares, healthcheck, reset admin e montagem das rotas
│   │
│   ├── config/
│   │   ├── database.js            # Conexões independentes (PostgreSQL e MongoDB) via env vars + controle de concorrência
│   │   ├── enums.js               # Enums canônicos (grau, turno, nível, status) usados nos dropdowns do front
│   │   └── scheduler.js           # Agendador diário (00:05) para resetar os dois bancos
│   │
│   ├── controllers/
│   │   ├── postgresController.js  # Rotas e lógica HTTP de /api/postgres/*
│   │   └── mongoController.js     # Rotas, lógica HTTP e normalização de /api/mongo/*
│   │
│   ├── models/
│   │   ├── rds/                   # ── Parte 1 ── Models do esquema relacional (PostgreSQL)
│   │   │   ├── usuario.js
│   │   │   ├── estudante.js
│   │   │   ├── vinculo.js
│   │   │   └── curso.js
│   │   └── mongo/                 # ── Parte 2 ── Schemas Mongoose das 4 entidades do CRUD
│   │       ├── usuario.js
│   │       ├── estudante.js
│   │       ├── vinculo.js
│   │       └── curso.js
│   │
│   ├── repositories/
│   │   ├── rds/                   # ── Parte 1 ── Acesso a dados via `pg` (PostgreSQL)
│   │   │   ├── usuarioRepo.js
│   │   │   ├── estudanteRepo.js
│   │   │   ├── vinculoRepo.js
│   │   │   └── cursoRepo.js
│   │   └── mongo/                 # ── Parte 2 ── Acesso a dados via Mongoose (MongoDB)
│   │       ├── usuarioRepo.js
│   │       ├── estudanteRepo.js
│   │       ├── vinculoRepo.js
│   │       └── cursoRepo.js
│   │
│   ├── Database/
│   │   ├── universidade-dump-engdados.sql       # ── Parte 1 ── Dump do esquema relacional (fonte da verdade)
│   │   ├── initPostgres.js                      # ── Parte 1 ── Inicialização e reset do schema PostgreSQL
│   │   ├── initMongo.js                         # ── Parte 2 ── Seed inicial e reset das coleções MongoDB
│   │   ├── mapeamento-mongodb-completo.js       # ── Parte 2 ── Documentação do mapeamento das 16 tabelas para MongoDB
│   │   ├── instanciar-colecoes.js               # ── Parte 2 ── Utilitário avulso para criar as 16 coleções/índices
│   │   └── esquema_estrela_universidade.sql     # ── Parte 3 ── DDL do esquema estrela (dimensões + fato)
│   │
│   ├── Pipelines/
│   │   └── Projeto-Universidade/                # ── Parte 3 ── Pipelines de ETL (Apache Hop)
│   │       ├── DW-universidade.hwf
│   │       ├── Periodos.hpl
│   │       ├── Departamentos.hpl
│   │       ├── Campus.hpl
│   │       ├── Disciplinas.hpl
│   │       ├── Docentes.hpl
│   │       ├── Turmas.hpl
│   │       └── *.csv
│   │
│   └── public/                    # Front-end estático (usado pelas Partes 1 e 2)
│       ├── index.html             # Tela de seleção de banco
│       ├── selecao.js             # Conecta via /api/<banco>/conectar e redireciona para o dashboard
│       ├── dashboard.html         # Tela principal do CRUD
│       ├── app.js                 # Lógica do CRUD, dropdowns de FK, enums e escape de HTML (XSS)
│       └── style.css
│
├── package.json
└── package-lock.json
```

## Parte 1 — CRUD Relacional (PostgreSQL / AWS RDS)

- **Banco**: PostgreSQL hospedado na AWS RDS (ou instância compatível).
- **Esquema**: `universidade` — dump em [`Src/Database/universidade-dump-engdados.sql`](Src/Database/universidade-dump-engdados.sql).
- **Inicialização automática**: [`Src/Database/initPostgres.js`](Src/Database/initPostgres.js) verifica se o schema já existe na primeira conexão; se não existir, executa o dump completo em transação.
- **Código**: `Src/models/rds/` + `Src/repositories/rds/` + `Src/controllers/postgresController.js`.

## Parte 2 — CRUD NoSQL (MongoDB)

- **Banco**: MongoDB.
- **Mapeamento lógico**: [`Src/Database/mapeamento-mongodb-completo.js`](Src/Database/mapeamento-mongodb-completo.js) documenta todas as 16 tabelas do esquema relacional.
- **Utilitário avulso**: para criar as 16 coleções com índices manualmente:
  ```bash
  node Src/Database/instanciar-colecoes.js <usuario> <senha> <host>
  ```
- **Inicialização automática**: [`Src/Database/initMongo.js`](Src/Database/initMongo.js) popula as 4 coleções do CRUD caso estejam vazias.
- **Código**: `Src/models/mongo/` + `Src/repositories/mongo/` + `Src/controllers/mongoController.js`.

## Parte 3 — Integração de Dados (Esquema Estrela + ETL)

- **Modelagem**: esquema estrela de turmas de graduação (`dim_tempo`, `dim_departamento`, `dim_campus`, `dim_disciplina`, `dim_professor` e `fato_turma`). DDL em [`Src/Database/esquema_estrela_universidade.sql`](Src/Database/esquema_estrela_universidade.sql).
- **ETL**: pipelines do **Apache Hop** em [`Src/Pipelines/Projeto-Universidade/`](Src/Pipelines/Projeto-Universidade/), orquestrados por `DW-universidade.hwf`.
- **Fontes**: banco relacional da Parte 1 (JDBC) e CSVs públicos do [dados.ufs.br](https://dados.ufs.br/group/ensino).

## Tecnologias utilizadas

| Camada             | Tecnologia                                |
|--------------------|-------------------------------------------|
| Back-end           | Node.js 24 + Express                      |
| Banco relacional   | PostgreSQL (AWS RDS) via `pg`             |
| Banco NoSQL        | MongoDB via `mongoose` / `mongodb`        |
| Front-end          | HTML + CSS + JavaScript puro              |
| Containerização    | Docker / Docker Compose                   |
| ETL                | Apache Hop                                |

## Pré-requisitos

- [Node.js](https://nodejs.org/) 20.12+ (recomendado **24**) e npm — ou Docker
- Instância PostgreSQL e/ou MongoDB acessíveis pela rede

## Variáveis de ambiente

Copie `.env.example` para `.env` e preencha os valores:

| Variável | Obrigatória | Padrão | Descrição |
|----------|-------------|--------|-----------|
| `PORT` | Não | `3000` | Porta HTTP do servidor |
| `TZ` | Não | `America/Sao_Paulo` | Fuso horário usado pelo scheduler de reset |
| `ENABLE_RESET_SCHEDULER` | Não | `true` | Ativa/desativa o reset automático diário às `00:05` |
| `RATE_LIMIT_MAX` | Não | `120` | Limite de requisições por minuto por IP em `/api/*` |
| `RESET_TOKEN` | Não | — | Token para habilitar `POST /api/admin/reset` |
| `DATABASE_URL` | Sim (Neon/URI) | — | String de conexão completa do PostgreSQL. Tem prioridade sobre `PG_HOST`/`USER`/`PASSWORD`/`DATABASE` |
| `PG_HOST` | Sim (PG avulso) | — | Host do PostgreSQL |
| `PG_PORT` | Não | `5432` | Porta do PostgreSQL |
| `PG_DATABASE` | Sim (PG avulso) | `BancoUFS` | Nome do banco PostgreSQL |
| `PG_USER` | Sim (PG avulso) | — | Usuário do PostgreSQL |
| `PG_PASSWORD` | Sim (PG avulso) | — | Senha do PostgreSQL |
| `PG_SSL` | Não | `true` | Habilita SSL (`false` para desabilitar) |
| `PG_SSL_REJECT_UNAUTHORIZED` | Não | `false` | Validação estrita de certificado SSL |
| `MONGO_URI` | Sim (Atlas) | — | String de conexão completa (`mongodb+srv://...`). Tem prioridade sobre `MONGO_HOST`/`USER`/`PASSWORD` |
| `MONGO_HOST` | Sim (próprio) | — | Host e porta do MongoDB (ex.: `host:27017`) |
| `MONGO_DATABASE` | Sim (Mongo) | `universidade` | Nome do banco MongoDB (também usado como `dbName` no Atlas) |
| `MONGO_USER` | Sim (próprio) | — | Usuário do MongoDB |
| `MONGO_PASSWORD` | Sim (próprio) | — | Senha do MongoDB |
| `MONGO_AUTH_SOURCE` | Não | `admin` | Banco de autenticação (`authSource`) |

> O arquivo `.env` é carregado automaticamente via `process.loadEnvFile` (nativo do Node.js) e está ignorado no `.gitignore`. Em produção, as variáveis podem ser injetadas diretamente pelo provedor de hospedagem.

## Instalação e execução

```bash
git clone <url-deste-repositório>
cd CRUD-EngenhariaDeDados
cp .env.example .env   # preencha as variáveis
npm install
npm start
```

O servidor sobe em `http://localhost:3000` (ou na porta definida em `PORT`).

## Execução com Docker

Com o arquivo `.env` preenchido:

```bash
docker compose up -d --build
```

Ou diretamente com Docker:

```bash
docker build -t crud-engenharia-dados .
docker run -d --name crud-engenharia-dados --env-file .env -p 3000:3000 crud-engenharia-dados
```

O container roda como usuário não-root (`node`), usa fuso horário `America/Sao_Paulo` e inclui `HEALTHCHECK` automático em `GET /health`.

## Como usar a aplicação

1. Abra `http://localhost:3000` no navegador.
2. Selecione o banco (**PostgreSQL** ou **MongoDB**) na tela inicial.
3. No painel, gerencie **Usuários**, **Cursos**, **Estudantes** e **Vínculos** (listar, filtrar, criar, editar e remover).
4. Use **Trocar BD** no cabeçalho para retornar à tela inicial e escolher o outro banco.

## Reset automático (modo vitrine)

- Todos os dias às **00:05** (no fuso `TZ`), [`Src/config/scheduler.js`](Src/config/scheduler.js) recria o schema PostgreSQL e repopula as coleções MongoDB com os dados de exemplo.
- Para hospedagens que hibernam por inatividade, configure `RESET_TOKEN` no ambiente e acione externamente via cron:
  ```bash
  curl -X POST https://seu-dominio/api/admin/reset -H "x-reset-token: $RESET_TOKEN"
  ```

## API — endpoints disponíveis

### Gerais
| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/health` | Healthcheck (`200 OK`) |
| GET | `/api/enums` | Retorna os enums (grau, turno, nível, status) para os dropdowns |
| POST | `/api/admin/reset` | Executa o reset dos dois bancos (exige `RESET_TOKEN`) |

### Por banco (`<db>` = `postgres` ou `mongo`)
| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/api/<db>/conectar` | Estabelece/valida conexão e inicializa o schema/seed se vazio |
| GET | `/api/<db>/status` | Retorna o status da conexão do banco |
| GET | `/api/<db>/usuario` | Lista usuários |
| POST | `/api/<db>/usuario` | Cria usuário |
| PUT | `/api/<db>/usuario/:cpf` | Atualiza usuário |
| DELETE | `/api/<db>/usuario/:cpf` | Remove usuário |
| GET | `/api/<db>/curso` | Lista cursos |
| POST | `/api/<db>/curso` | Cria curso |
| PUT | `/api/<db>/curso/:id` | Atualiza curso |
| DELETE | `/api/<db>/curso/:id` | Remove curso |
| GET | `/api/<db>/estudante` | Lista estudantes (com curso/status do vínculo mais recente) |
| POST | `/api/<db>/estudante` | Cria estudante + vínculo inicial |
| PUT | `/api/<db>/estudante/:mat` | Atualiza estudante e seu vínculo mais recente |
| DELETE | `/api/<db>/estudante/:mat` | Remove estudante, seus vínculos e seu usuário |
| GET | `/api/<db>/vinculo` | Lista vínculos |
| POST | `/api/<db>/vinculo` | Cria vínculo |
| PUT | `/api/<db>/vinculo/:id` | Atualiza vínculo |
| DELETE | `/api/<db>/vinculo/:id` | Remove vínculo |
