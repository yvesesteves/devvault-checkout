# DevVault — Digital Products Checkout Platform

[![CI — Build & Tests](https://github.com/yvesesteves/devvault-checkout/actions/workflows/ci.yml/badge.svg)](https://github.com/yvesesteves/devvault-checkout/actions/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

Plataforma Full Stack de comercialização de produtos digitais (e-books, templates, cursos e mentorias) com catálogo, checkout validado, acompanhamento de transações em tempo real, histórico paginado e camada de pagamentos desacoplada.

O projeto foi estruturado para aplicar na prática fundamentos críticos de sistemas de pagamento em produção: **cálculo de valores 100% server-side**, **máquina de estados explícita**, **idempotência ponta a ponta**, **processamento seguro de webhooks** e **testes automatizados**.

---

## Principais Funcionalidades

* **Catálogo e filtros:** listagem de produtos digitais ativos servidos pelo PostgreSQL com filtro por categoria e interface responsiva (mobile-first).
* **Checkout seguro e validado:** formulário com máscaras dinâmicas de CPF/CNPJ e telefone, validação client-side e server-side (Zod), escolha de método (`PIX`, `CREDIT_CARD`, `BOLETO`) e proteção contra envios duplicados via `Idempotency-Key`.
* **Acompanhamento completo do pedido:** visualização clara para todos os estados (`INITIATED`, `PENDING` / `AWAITING_PAYMENT`, `PAID`, `FAILED`, `CANCELLED`), PIX copia-e-cola, download de comprovante/licença digital após aprovação, cancelamento e nova tentativa (`retry`) em caso de falha.
* **Histórico de pedidos:** consulta paginada com filtros por status e e-mail do comprador.
* **Integração de pagamentos via Strategy/Adapter:** integração server-side com a **Pagsmile Sandbox** e adaptador **`MOCK`** explícito que permite simular aprovação, recusa e cancelamento localmente sem depender de credenciais externas.
* **Webhooks seguros e idempotentes:** verificação de segredo em tempo constante (`crypto.timingSafeEqual`) e deduplicação persistida em banco (`webhook_events`).
* **Observabilidade e documentação:** documentação interativa OpenAPI/Swagger em `/api-docs` e logs estruturados em JSON (Pino) com sanitização automática de cabeçalhos sensíveis.

---

## Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Backend** | Node.js 22, Express, TypeScript, Prisma ORM, Zod, Pino, Helmet, Swagger UI |
| **Banco de Dados** | PostgreSQL 16 (valores monetários em centavos `Int`, migrations versionadas e seed idempotente) |
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, React Router DOM, Lucide React |
| **Qualidade & Testes** | Vitest, Supertest (testes unitários e de integração com banco real) |
| **Infraestrutura & CI** | Docker (multi-stage builds + Nginx SPA), Docker Compose, GitHub Actions |

---

## Arquitetura e Decisões Técnicas

O monorepo separa claramente **API**, **camada de integração externa** e **interface web**:

```text
devvault-checkout/
├── .github/workflows/ci.yml        # Pipeline CI (TypeCheck, testes e build)
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma           # Modelagem: Product, Order, Payment, WebhookEvent
│   │   └── seed.ts                 # Seed idempotente (upsert) com 5 produtos digitais
│   ├── src/
│   │   ├── config/                 # Validação fail-fast de env (Zod), Prisma, Pino e Swagger
│   │   ├── controllers/            # Camada HTTP (parsing de entrada e status codes)
│   │   ├── domain/                 # Hierarquia de AppErrors e máquina de estados
│   │   ├── gateways/               # Interface PaymentGateway + Pagsmile + Mock + Factory
│   │   ├── middlewares/            # Error handler global padronizado
│   │   ├── routes/                 # Rotas versionadas (/api/v1) e healthcheck
│   │   ├── services/               # Regras de negócio, transações ACID e idempotência
│   │   └── validators/             # Schemas Zod de entrada e webhook
│   └── tests/                      # Suítes unitárias e de integração (Vitest + Supertest)
├── frontend/
│   ├── public/img/                 # Identidade visual e favicon
│   ├── src/
│   │   ├── components/             # Layout responsivo e StatusBadge
│   │   ├── pages/                  # Catalog, Checkout, OrderStatus e OrdersHistory
│   │   ├── services/               # Cliente HTTP tipado com suporte a Idempotency-Key
│   │   ├── types/                  # Contratos TypeScript alinhados à API
│   │   └── utils/                  # Formatação de moeda, datas e máscaras
│   └── nginx.conf                  # Roteamento SPA em produção
├── docker-compose.yml
└── .env.example
```

### Destaques de Segurança e Confiabilidade

1. **Preço calculado exclusivamente no servidor:** o frontend envia apenas `productId` e `quantity`; o backend consulta o valor oficial no PostgreSQL e armazena tudo em centavos (`Int`) para evitar imprecisões de ponto flutuante.
2. **Máquina de estados estrita (`orderStateMachine.ts`):** bloqueia com HTTP `409 Conflict` qualquer transição inválida (como cancelar um pedido já `PAID` ou aprovar um pedido `CANCELLED`).
3. **Separação entre `Order` e `Payment`:** mantém o histórico completo de tentativas de pagamento de um mesmo pedido (permitindo `retry` em falhas sem perder rastreabilidade).
4. **Credenciais restritas ao backend:** chaves de API e segredos de webhook existem apenas em variáveis de ambiente do servidor e nunca são expostos ao navegador.

---

## Como Executar

### Opção 1: Docker Compose (recomendada — sobe tudo em 1 comando)

Pré-requisitos: **Docker** e **Docker Compose**.

```bash
# 1. Clone o repositório
git clone [https://github.com/yvesesteves/devvault-checkout.git](https://github.com/yvesesteves/devvault-checkout.git)
cd devvault-checkout

# 2. Crie o arquivo de variáveis de ambiente
cp .env.example .env

# 3. Suba PostgreSQL, Backend (com migrations + seed automáticos) e Frontend
docker compose up --build
```

Após subir os containers, acesse:

* **Frontend:** `http://localhost:5173`
* **API Healthcheck:** `http://localhost:3001/api/v1/health`
* **Swagger UI (Documentação interativa):** `http://localhost:3001/api-docs`

---

### Opção 2: Execução Local (desenvolvimento)

Pré-requisitos: **Node.js 20+** e **Docker** (para o PostgreSQL).

```bash
# 1. Configure os arquivos .env
cp .env.example .env
cp .env.example backend/.env
echo "VITE_API_URL=http://localhost:3001/api/v1" > frontend/.env

# 2. Suba apenas o PostgreSQL
docker compose up -d postgres

# 3. Instale dependências, aplique migrations, rode o seed e inicie o backend
cd backend
npm install
npx prisma migrate deploy
npm run prisma:seed
npm run dev
```

Em um segundo terminal, inicie o frontend:

```bash
cd frontend
npm install
npm run dev
```

---

## Variáveis de Ambiente

Todas as variáveis estão documentadas em `.env.example` (sem segredos reais):

| Variável | Padrão | Descrição |
| :--- | :--- | :--- |
| `DATABASE_URL` | `postgresql://...` | String de conexão do PostgreSQL utilizada pelo Prisma |
| `PORT` | `3001` | Porta HTTP do servidor Express |
| `CORS_ORIGIN` | `http://localhost:5173` | Origens permitidas no CORS (separadas por vírgula) |
| `PAYMENT_PROVIDER` | `mock` | Provedor ativo: `mock` (simulador local) ou `pagsmile` (Sandbox oficial) |
| `APP_BASE_URL` | `http://localhost:3001` | URL base da API (usada no `notify_url` e Swagger) |
| `FRONTEND_BASE_URL` | `http://localhost:5173` | URL base do frontend (usada no `return_url`) |
| `PAGSMILE_BASE_URL` | `https://gateway-test.pagsmile.com` | Endpoint base do ambiente Sandbox da Pagsmile |
| `PAGSMILE_APP_ID` | *(vazio)* | App ID da Pagsmile (obrigatório apenas se `PAYMENT_PROVIDER=pagsmile`) |
| `PAGSMILE_SECURITY_KEY` | *(vazio)* | Security Key da Pagsmile (obrigatória apenas se `PAYMENT_PROVIDER=pagsmile`) |
| `PAGSMILE_WEBHOOK_SECRET` | `dev_webhook_secret_change_me` | Segredo validado no cabeçalho `x-webhook-secret` |
| `VITE_API_URL` | `http://localhost:3001/api/v1` | URL da API consumida pelo frontend |

---

## Fluxo de Pagamento (Pagsmile Sandbox e Modo MOCK)

A camada de pagamentos segue o padrão **Strategy/Adapter** (`backend/src/gateways/`):

* **Modo `MOCK` (padrão):** ativado por padrão para que qualquer pessoa execute e teste o projeto imediatamente sem precisar criar conta na gateway. A interface sinaliza explicitamente o selo **"Gateway: Modo Simulado"** e exibe controles para simular aprovação (`PAID`), falha (`FAILED`) e cancelamento (`CANCELLED`), passando pelas mesmas validações de domínio e persistência da integração real.
* **Modo `PAGSMILE` (Sandbox):** alterando `PAYMENT_PROVIDER=pagsmile` e informando `PAGSMILE_APP_ID` e `PAGSMILE_SECURITY_KEY` no `.env`, o backend realiza chamadas autenticadas via Basic Auth para `/trade/create` e `/trade/query`, recebe notificações assíncronas em `POST /api/v1/webhooks/pagsmile` e sincroniza estados sob demanda via `POST /api/v1/orders/:id/sync`.

---

## Documentação da API

A especificação OpenAPI 3.0 completa está disponível em `http://localhost:3001/api-docs` (e em JSON em `/api-docs.json`).

### Principais Endpoints

| Método | Rota | Descrição |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Verifica saúde da API, conexão com PostgreSQL e gateway ativa |
| `GET` | `/api/v1/products` | Lista produtos digitais ativos |
| `GET` | `/api/v1/products/:idOrSlug` | Retorna detalhes de um produto por UUID ou slug |
| `GET` | `/api/v1/orders` | Lista pedidos com paginação (`page`, `limit`) e filtros (`status`, `email`) |
| `POST` | `/api/v1/orders` | Cria pedido e inicia pagamento (suporta cabeçalho `Idempotency-Key`) |
| `GET` | `/api/v1/orders/:id` | Consulta estado atual do pedido e histórico de transações |
| `POST` | `/api/v1/orders/:id/sync` | Sincroniza status diretamente com a gateway |
| `POST` | `/api/v1/orders/:id/retry` | Cria nova tentativa de pagamento para pedidos em estado `FAILED` |
| `POST` | `/api/v1/orders/:id/cancel` | Cancela pedido pendente ou com falha |
| `POST` | `/api/v1/orders/:id/simulate` | Simula retorno da gateway (`PAID`, `FAILED`, `CANCELLED`) no modo `MOCK` |
| `POST` | `/api/v1/webhooks/pagsmile` | Processa notificações assíncronas com `x-webhook-secret` e idempotência |

### Exemplo — Criar pedido com Idempotência

```bash
curl -X POST http://localhost:3001/api/v1/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000" \
  -d '{
    "productId": "<UUID_DO_PRODUTO>",
    "quantity": 1,
    "paymentMethod": "PIX",
    "customer": {
      "name": "Ana Silva",
      "email": "ana@exemplo.com",
      "document": "52998224725",
      "phone": "11988887777"
    }
  }'
```

### Exemplo — Simular Webhook Autenticado

```bash
curl -X POST http://localhost:3001/api/v1/webhooks/pagsmile \
  -H "Content-Type: application/json" \
  -H "x-webhook-secret: dev_webhook_secret_change_me" \
  -d '{
    "event_id": "evt_001",
    "trade_no": "MOCK-PAY-XXXXXX",
    "trade_status": "SUCCESS"
  }'
```

---

## Testes Automatizados

Os testes utilizam **Vitest** e **Supertest**, cobrindo:
* **Unitários (`tests/unit/`):** máquina de estados de pedidos/pagamentos e normalização de status da Pagsmile.
* **Integração (`tests/integration/`):** healthcheck, listagem de produtos, validação Zod (`422`), cálculo de total no servidor, replay com `Idempotency-Key`, bloqueio de cancelamento pós-aprovação (`409`), fluxo de `retry` após falha, autenticação de webhook (`401`) e deduplicação de eventos.

Com o PostgreSQL rodando e o seed aplicado:

```bash
cd backend
npm test
```

O pipeline em `.github/workflows/ci.yml` executa automaticamente toda essa validação (além de `tsc --noEmit` e build de produção do frontend) a cada push na branch `main`.

---


*Developed by Yves Esteves* 
[GitHub](https://github.com/yvesesteves) • [LinkedIn](https://linkedin.com/in/yvesesteves) • [Portfólio](https://yves-portfolio-sepia.vercel.app)
