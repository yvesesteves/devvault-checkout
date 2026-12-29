import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { env } from '../../src/config/env';
import { prisma } from '../../src/config/prisma';

const app = createApp();

describe('DevVault Checkout API (Integration)', () => {
  let productId: string;
  let productPriceCents: number;
  const createdOrderIds: string[] = [];
  const createdEventKeys: string[] = [];

  beforeAll(async () => {
    const product = await prisma.product.findFirst({ where: { active: true } });
    if (!product) {
      throw new Error('Execute "npm run prisma:seed" antes de rodar os testes de integração.');
    }
    productId = product.id;
    productPriceCents = product.priceCents;
  });

  afterAll(async () => {
    // Limpa apenas os registros gerados nesta execução, preservando o catálogo do seed
    if (createdEventKeys.length > 0) {
      await prisma.webhookEvent.deleteMany({
        where: { eventKey: { in: createdEventKeys } },
      });
    }
    if (createdOrderIds.length > 0) {
      await prisma.order.deleteMany({
        where: { id: { in: createdOrderIds } },
      });
    }
    await prisma.$disconnect();
  });

  it('GET /api/v1/health retorna status ok e banco conectado', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  it('GET /api/v1/products lista os produtos digitais ativos', async () => {
    const res = await request(app).get('/api/v1/products');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });

  it('POST /api/v1/orders retorna 422 para dados de cliente inválidos', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .send({
        productId,
        quantity: 1,
        paymentMethod: 'PIX',
        customer: {
          name: 'Jo',
          email: 'email-invalido',
          document: '11111111111',
        },
      });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/orders calcula total no servidor e respeita Idempotency-Key', async () => {
    const idempotencyKey = `test-idem-${crypto.randomUUID()}`;
    const payload = {
      productId,
      quantity: 2,
      paymentMethod: 'PIX',
      customer: {
        name: 'Maria Oliveira',
        email: 'maria.teste@devvault.io',
        document: '52998224725',
        phone: '11988887777',
      },
    };

    const first = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', idempotencyKey)
      .send(payload);

    expect(first.status).toBe(201);
    expect(first.body.data.totalCents).toBe(productPriceCents * 2);
    expect(first.body.data.status).toBe('AWAITING_PAYMENT');
    expect(first.body.data.payments).toHaveLength(1);
    createdOrderIds.push(first.body.data.id);

    // Repetição com a mesma chave deve retornar o mesmo pedido sem duplicar cobrança
    const replay = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', idempotencyKey)
      .send(payload);

    expect(replay.status).toBe(200);
    expect(replay.headers['x-idempotent-replayed']).toBe('true');
    expect(replay.body.data.id).toBe(first.body.data.id);
  });

  it('bloqueia cancelamento após aprovação (proteção da máquina de estados)', async () => {
    const createRes = await request(app)
      .post('/api/v1/orders')
      .send({
        productId,
        quantity: 1,
        paymentMethod: 'PIX',
        customer: {
          name: 'Carlos Pereira',
          email: 'carlos.teste@devvault.io',
          document: '12345678909',
        },
      });

    const orderId = createRes.body.data.id as string;
    createdOrderIds.push(orderId);

    const paidRes = await request(app)
      .post(`/api/v1/orders/${orderId}/simulate`)
      .send({ status: 'PAID' });

    expect(paidRes.status).toBe(200);
    expect(paidRes.body.data.status).toBe('PAID');

    // Pedido já pago não pode ser cancelado
    const cancelRes = await request(app).post(`/api/v1/orders/${orderId}/cancel`);
    expect(cancelRes.status).toBe(409);
    expect(cancelRes.body.error.code).toBe('CONFLICT');
  });

  it('permite nova tentativa (retry) quando o pagamento falha', async () => {
    const createRes = await request(app)
      .post('/api/v1/orders')
      .send({
        productId,
        quantity: 1,
        paymentMethod: 'CREDIT_CARD',
        customer: {
          name: 'Lucas Mendes',
          email: 'lucas.teste@devvault.io',
          document: '98765432100',
        },
      });

    const orderId = createRes.body.data.id as string;
    createdOrderIds.push(orderId);

    const failRes = await request(app)
      .post(`/api/v1/orders/${orderId}/simulate`)
      .send({ status: 'FAILED', failureReason: 'Cartão recusado (teste)' });

    expect(failRes.status).toBe(200);
    expect(failRes.body.data.status).toBe('FAILED');

    const retryRes = await request(app)
      .post(`/api/v1/orders/${orderId}/retry`)
      .send({ paymentMethod: 'PIX' });

    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.status).toBe('AWAITING_PAYMENT');
    expect(retryRes.body.data.payments).toHaveLength(2);
  });

  it('POST /api/v1/webhooks/pagsmile exige segredo válido e deduplica eventos repetidos', async () => {
    const createRes = await request(app)
      .post('/api/v1/orders')
      .send({
        productId,
        quantity: 1,
        paymentMethod: 'PIX',
        customer: {
          name: 'Fernanda Costa',
          email: 'fernanda.teste@devvault.io',
          document: '45678912301',
        },
      });

    const order = createRes.body.data;
    const externalId = order.payments[0].externalId as string;
    const eventId = `evt-test-${crypto.randomUUID()}`;
    createdOrderIds.push(order.id);
    createdEventKeys.push(eventId);

    // Sem cabeçalho de segredo -> 401
    const unauthorized = await request(app).post('/api/v1/webhooks/pagsmile').send({
      event_id: eventId,
      trade_no: externalId,
      trade_status: 'SUCCESS',
    });
    expect(unauthorized.status).toBe(401);

    // Com segredo válido -> processa e aprova pedido
    const firstWebhook = await request(app)
      .post('/api/v1/webhooks/pagsmile')
      .set('x-webhook-secret', env.PAGSMILE_WEBHOOK_SECRET)
      .send({
        event_id: eventId,
        trade_no: externalId,
        trade_status: 'SUCCESS',
      });

    expect(firstWebhook.status).toBe(200);
    expect(firstWebhook.body.data.duplicate).toBe(false);
    expect(firstWebhook.body.data.orderStatus).toBe('PAID');

    // Reenvio do mesmo evento -> ignorado com idempotência
    const duplicateWebhook = await request(app)
      .post('/api/v1/webhooks/pagsmile')
      .set('x-webhook-secret', env.PAGSMILE_WEBHOOK_SECRET)
      .send({
        event_id: eventId,
        trade_no: externalId,
        trade_status: 'SUCCESS',
      });

    expect(duplicateWebhook.status).toBe(200);
    expect(duplicateWebhook.body.data.duplicate).toBe(true);
  });
});
