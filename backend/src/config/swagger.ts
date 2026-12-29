import { env } from './env';

/** Especificação OpenAPI 3.0 servida interativamente em /api-docs */
export const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'DevVault Checkout API',
    version: '1.0.0',
    description:
      'API REST Full Stack para venda de produtos digitais com checkout, máquina de estados, idempotência, integração Pagsmile Sandbox e simulador documentado (modo MOCK).',
  },
  servers: [
    {
      url: `${env.APP_BASE_URL}/api/v1`,
      description: 'Ambiente atual',
    },
  ],
  tags: [
    { name: 'Health', description: 'Monitoramento e configuração ativa' },
    { name: 'Products', description: 'Catálogo de produtos digitais' },
    { name: 'Orders', description: 'Pedidos, checkout e acompanhamento de pagamento' },
    { name: 'Webhooks', description: 'Notificações assíncronas da gateway de pagamento' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Verifica saúde da API, conexão com PostgreSQL e gateway ativa',
        responses: {
          '200': { description: 'Serviço operacional' },
        },
      },
    },
    '/products': {
      get: {
        tags: ['Products'],
        summary: 'Lista todos os produtos digitais ativos',
        responses: {
          '200': { description: 'Lista de produtos retornada com sucesso' },
        },
      },
    },
    '/products/{idOrSlug}': {
      get: {
        tags: ['Products'],
        summary: 'Retorna detalhes de um produto por UUID ou slug',
        parameters: [
          { name: 'idOrSlug', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Produto encontrado' },
          '404': { description: 'Produto não encontrado' },
        },
      },
    },
    '/orders': {
      get: {
        tags: ['Orders'],
        summary: 'Lista histórico de pedidos com paginação e filtros',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          {
            name: 'status',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['PENDING', 'AWAITING_PAYMENT', 'PAID', 'FAILED', 'CANCELLED'],
            },
          },
          { name: 'email', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Pedidos retornados com metadados de paginação' },
        },
      },
      post: {
        tags: ['Orders'],
        summary: 'Cria um pedido e inicia o pagamento na gateway configurada',
        parameters: [
          {
            name: 'Idempotency-Key',
            in: 'header',
            required: false,
            description: 'Chave única para evitar pedidos duplicados em retentativas',
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['productId', 'quantity', 'paymentMethod', 'customer'],
                properties: {
                  productId: { type: 'string', format: 'uuid' },
                  quantity: { type: 'integer', minimum: 1, maximum: 10, example: 1 },
                  paymentMethod: {
                    type: 'string',
                    enum: ['PIX', 'CREDIT_CARD', 'BOLETO'],
                    example: 'PIX',
                  },
                  customer: {
                    type: 'object',
                    required: ['name', 'email', 'document'],
                    properties: {
                      name: { type: 'string', example: 'Ana Silva' },
                      email: { type: 'string', format: 'email', example: 'ana@exemplo.com' },
                      document: { type: 'string', example: '12345678909' },
                      phone: { type: 'string', example: '11999998888' },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          '201': { description: 'Pedido criado e pagamento iniciado' },
          '200': { description: 'Resposta idempotente reaproveitada (X-Idempotent-Replayed: true)' },
          '404': { description: 'Produto não encontrado' },
          '422': { description: 'Erro de validação nos dados enviados' },
          '502': { description: 'Erro ao comunicar com a gateway de pagamento' },
        },
      },
    },
    '/orders/{id}': {
      get: {
        tags: ['Orders'],
        summary: 'Consulta o estado atual de um pedido e suas transações',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        responses: {
          '200': { description: 'Pedido encontrado' },
          '404': { description: 'Pedido não encontrado' },
        },
      },
    },
    '/orders/{id}/sync': {
      post: {
        tags: ['Orders'],
        summary: 'Sincroniza o status do pagamento diretamente com a gateway',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        responses: {
          '200': { description: 'Status atualizado/verificado' },
          '404': { description: 'Pedido não encontrado' },
        },
      },
    },
    '/orders/{id}/cancel': {
      post: {
        tags: ['Orders'],
        summary: 'Cancela um pedido pendente ou com falha',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        responses: {
          '200': { description: 'Pedido cancelado' },
          '409': { description: 'Transição inválida (ex.: pedido já pago)' },
        },
      },
    },
    '/orders/{id}/retry': {
      post: {
        tags: ['Orders'],
        summary: 'Gera uma nova tentativa de pagamento para um pedido com falha',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  paymentMethod: { type: 'string', enum: ['PIX', 'CREDIT_CARD', 'BOLETO'] },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Nova tentativa iniciada' },
          '409': { description: 'Pedido não está em estado FAILED' },
        },
      },
    },
    '/orders/{id}/simulate': {
      post: {
        tags: ['Orders'],
        summary: 'Simula aprovação, falha ou cancelamento quando o provedor é MOCK',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['PAID', 'FAILED', 'CANCELLED'] },
                  failureReason: { type: 'string', example: 'Saldo insuficiente (simulado)' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Estado simulado aplicado com validação da máquina de estados' },
          '400': { description: 'Disponível apenas no modo MOCK' },
          '409': { description: 'Transição de estado proibida' },
        },
      },
    },
    '/webhooks/pagsmile': {
      post: {
        tags: ['Webhooks'],
        summary: 'Recebe notificações assíncronas da gateway com validação de segredo e idempotência',
        parameters: [
          {
            name: 'x-webhook-secret',
            in: 'header',
            required: true,
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['trade_status'],
                properties: {
                  event_id: { type: 'string', example: 'evt_123456' },
                  trade_no: { type: 'string', example: 'MOCK-PAY-ABCDEF123456' },
                  out_trade_no: { type: 'string', example: 'DV-20261229-A1B2C3' },
                  trade_status: { type: 'string', example: 'SUCCESS' },
                  failure_reason: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Evento processado ou deduplicado com sucesso' },
          '401': { description: 'Segredo do webhook inválido ou ausente' },
          '404': { description: 'Transação não encontrada' },
          '409': { description: 'Transição de estado inválida' },
        },
      },
    },
  },
};
