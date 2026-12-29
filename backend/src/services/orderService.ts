import crypto from 'node:crypto';
import {
  OrderStatus,
  PaymentMethod,
  PaymentProvider,
  PaymentStatus,
  Prisma,
} from '@prisma/client';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { prisma } from '../config/prisma';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../domain/appErrors';
import {
  assertOrderTransition,
  assertPaymentTransition,
  mapPaymentStatusToOrderStatus,
} from '../domain/orderStateMachine';
import { PagsmilePaymentGateway } from '../gateways/pagsmilePaymentGateway';
import { PaymentGateway } from '../gateways/paymentGateway.interface';
import { createPaymentGateway } from '../gateways/paymentGatewayFactory';
import {
  CreateOrderDTO,
  ListOrdersQueryDTO,
  PagsmileWebhookDTO,
  SimulatePaymentDTO,
} from '../validators/schemas';

const orderInclude = {
  product: true,
  payments: {
    orderBy: { createdAt: 'desc' as const },
  },
};

export class OrderService {
  // Injeção de dependência facilita trocar o provedor em testes automatizados
  constructor(private readonly gateway: PaymentGateway = createPaymentGateway()) {}

  private generateOrderNumber(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `DV-${datePart}-${randomPart}`;
  }

  /**
   * Cria o pedido com preço sempre calculado no servidor e inicia o pagamento na gateway.
   * Suporta Idempotency-Key para evitar pedidos/cobranças duplicadas em retentativas de rede.
   */
  public async createOrderWithPayment(input: CreateOrderDTO, rawIdempotencyKey?: string) {
    const idempotencyKey = rawIdempotencyKey?.trim() || undefined;

    if (idempotencyKey) {
      const existingOrder = await prisma.order.findUnique({
        where: { idempotencyKey },
        include: orderInclude,
      });

      if (existingOrder) {
        return {
          order: existingOrder,
          replayed: true,
          gateway: {
            provider: this.gateway.provider,
            isSimulated: this.gateway.isSimulated,
          },
        };
      }
    }

    const product = await prisma.product.findFirst({
      where: { id: input.productId, active: true },
    });

    if (!product) {
      throw new NotFoundError('Produto selecionado não está disponível.');
    }

    // Segurança: o valor total é sempre calculado no backend a partir do catálogo persistido
    const unitPriceCents = product.priceCents;
    const totalCents = unitPriceCents * input.quantity;
    const orderNumber = this.generateOrderNumber();

    const order = await prisma.order.create({
      data: {
        orderNumber,
        productId: product.id,
        quantity: input.quantity,
        unitPriceCents,
        totalCents,
        currency: product.currency,
        status: OrderStatus.PENDING,
        customerName: input.customer.name,
        customerEmail: input.customer.email,
        customerDocument: input.customer.document,
        customerPhone: input.customer.phone ?? null,
        idempotencyKey,
      },
    });

    try {
      const gatewayResult = await this.gateway.createPayment({
        orderId: order.id,
        orderNumber: order.orderNumber,
        amountCents: totalCents,
        currency: order.currency,
        method: input.paymentMethod,
        productName: product.name,
        customer: {
          name: order.customerName,
          email: order.customerEmail,
          document: order.customerDocument,
          phone: order.customerPhone,
        },
      });

      const nextOrderStatus = mapPaymentStatusToOrderStatus(gatewayResult.status);
      assertOrderTransition(order.status, nextOrderStatus);

      const updatedOrder = await prisma.$transaction(async (tx) => {
        await tx.payment.create({
          data: {
            orderId: order.id,
            provider: gatewayResult.provider,
            method: input.paymentMethod,
            externalId: gatewayResult.externalId,
            status: gatewayResult.status,
            amountCents: totalCents,
            currency: order.currency,
            checkoutUrl: gatewayResult.checkoutUrl,
            qrCodeText: gatewayResult.qrCodeText,
            expiresAt: gatewayResult.expiresAt,
            paidAt: gatewayResult.status === PaymentStatus.PAID ? new Date() : null,
            rawResponse: gatewayResult.rawResponse as Prisma.InputJsonValue,
          },
        });

        return tx.order.update({
          where: { id: order.id },
          data: { status: nextOrderStatus },
          include: orderInclude,
        });
      });

      return {
        order: updatedOrder,
        replayed: false,
        gateway: {
          provider: this.gateway.provider,
          isSimulated: this.gateway.isSimulated,
        },
      };
    } catch (error) {
      // Registra falha no pedido para manter rastreabilidade caso a gateway rejeite a chamada
      await prisma.$transaction([
        prisma.payment.create({
          data: {
            orderId: order.id,
            provider: this.gateway.provider,
            method: input.paymentMethod,
            status: PaymentStatus.FAILED,
            amountCents: totalCents,
            currency: order.currency,
            failureReason: error instanceof Error ? error.message : 'Erro ao iniciar pagamento',
          },
        }),
        prisma.order.update({
          where: { id: order.id },
          data: { status: OrderStatus.FAILED },
        }),
      ]);

      throw error;
    }
  }

  public async listOrders(query: ListOrdersQueryDTO) {
    const where: Prisma.OrderWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.email ? { customerEmail: { contains: query.email, mode: 'insensitive' } } : {}),
    };

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: orderInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      prisma.order.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  public async getOrderById(id: string) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: orderInclude,
    });

    if (!order) {
      throw new NotFoundError('Pedido não encontrado.');
    }

    return {
      order,
      gateway: {
        provider: this.gateway.provider,
        isSimulated: this.gateway.isSimulated,
      },
    };
  }

  /** Cancela pedido e eventual tentativa pendente, bloqueando cancelamento de pedidos já pagos. */
  public async cancelOrder(id: string) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: orderInclude,
    });

    if (!order) {
      throw new NotFoundError('Pedido não encontrado.');
    }

    assertOrderTransition(order.status, OrderStatus.CANCELLED);

    const updated = await prisma.$transaction(async (tx) => {
      const latestPayment = order.payments[0];
      if (
        latestPayment &&
        (latestPayment.status === PaymentStatus.INITIATED ||
          latestPayment.status === PaymentStatus.PENDING)
      ) {
        assertPaymentTransition(latestPayment.status, PaymentStatus.CANCELLED);
        await tx.payment.update({
          where: { id: latestPayment.id },
          data: { status: PaymentStatus.CANCELLED },
        });
      }

      return tx.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.CANCELLED },
        include: orderInclude,
      });
    });

    return { order: updated };
  }

  /** Permite gerar uma nova tentativa de pagamento apenas quando o pedido anterior falhou. */
  public async retryPayment(id: string, requestedMethod?: PaymentMethod) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: orderInclude,
    });

    if (!order) {
      throw new NotFoundError('Pedido não encontrado.');
    }

    if (order.status !== OrderStatus.FAILED) {
      throw new ConflictError(
        `Nova tentativa permitida apenas para pedidos com status FAILED (atual: ${order.status}).`
      );
    }

    const method = requestedMethod ?? order.payments[0]?.method ?? PaymentMethod.PIX;

    const gatewayResult = await this.gateway.createPayment({
      orderId: order.id,
      orderNumber: `${order.orderNumber}-R${order.payments.length + 1}`,
      amountCents: order.totalCents,
      currency: order.currency,
      method,
      productName: order.product.name,
      customer: {
        name: order.customerName,
        email: order.customerEmail,
        document: order.customerDocument,
        phone: order.customerPhone,
      },
    });

    const nextOrderStatus = mapPaymentStatusToOrderStatus(gatewayResult.status);
    assertOrderTransition(order.status, nextOrderStatus);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.payment.create({
        data: {
          orderId: order.id,
          provider: gatewayResult.provider,
          method,
          externalId: gatewayResult.externalId,
          status: gatewayResult.status,
          amountCents: order.totalCents,
          currency: order.currency,
          checkoutUrl: gatewayResult.checkoutUrl,
          qrCodeText: gatewayResult.qrCodeText,
          expiresAt: gatewayResult.expiresAt,
          rawResponse: gatewayResult.rawResponse as Prisma.InputJsonValue,
        },
      });

      return tx.order.update({
        where: { id: order.id },
        data: { status: nextOrderStatus },
        include: orderInclude,
      });
    });

    return { order: updated };
  }

  /** Consulta o status real na Pagsmile Sandbox e sincroniza com a máquina de estados local. */
  public async syncOrderPayment(id: string) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: orderInclude,
    });

    if (!order) {
      throw new NotFoundError('Pedido não encontrado.');
    }

    const latestPayment = order.payments[0];
    if (!latestPayment || !latestPayment.externalId) {
      return { order, synced: false };
    }

    // No modo simulado, o estado persistido no banco já é a fonte da verdade
    if (latestPayment.provider === PaymentProvider.MOCK) {
      return { order, synced: false };
    }

    const remote = await this.gateway.getPaymentStatus(latestPayment.externalId, order.orderNumber);

    if (remote.status === latestPayment.status) {
      return { order, synced: true };
    }

    const nextOrderStatus = mapPaymentStatusToOrderStatus(remote.status);
    assertPaymentTransition(latestPayment.status, remote.status);
    assertOrderTransition(order.status, nextOrderStatus);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: latestPayment.id },
        data: {
          status: remote.status,
          paidAt: remote.status === PaymentStatus.PAID ? new Date() : latestPayment.paidAt,
          rawResponse: remote.rawResponse as Prisma.InputJsonValue,
        },
      });

      return tx.order.update({
        where: { id: order.id },
        data: { status: nextOrderStatus },
        include: orderInclude,
      });
    });

    return { order: updated, synced: true };
  }

  /**
   * Endpoint de simulação explícito para o modo MOCK.
   * Respeita integralmente a máquina de estados (ex.: impede aprovar um pedido cancelado).
   */
  public async simulateMockPayment(id: string, input: SimulatePaymentDTO) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: orderInclude,
    });

    if (!order) {
      throw new NotFoundError('Pedido não encontrado.');
    }

    const latestPayment = order.payments[0];
    if (!latestPayment) {
      throw new BadRequestError('Nenhuma transação encontrada para este pedido.');
    }

    if (latestPayment.provider !== PaymentProvider.MOCK) {
      throw new BadRequestError(
        'A simulação manual só é permitida para pagamentos criados no modo MOCK.'
      );
    }

    const nextOrderStatus = mapPaymentStatusToOrderStatus(input.status);
    assertPaymentTransition(latestPayment.status, input.status);
    assertOrderTransition(order.status, nextOrderStatus);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: latestPayment.id },
        data: {
          status: input.status,
          paidAt: input.status === PaymentStatus.PAID ? new Date() : null,
          failureReason:
            input.status === PaymentStatus.FAILED
              ? input.failureReason || 'Transação recusada no simulador de pagamentos.'
              : null,
        },
      });

      return tx.order.update({
        where: { id: order.id },
        data: { status: nextOrderStatus },
        include: orderInclude,
      });
    });

    return { order: updated };
  }

  /**
   * Processamento seguro e idempotente de webhooks da gateway.
   * Valida o segredo compartilhado em tempo constante e deduplica eventos repetidos no banco.
   */
  public async handlePagsmileWebhook(payload: PagsmileWebhookDTO, providedSecret?: string) {
    this.verifyWebhookSecret(providedSecret);

    const payment = await this.findPaymentForWebhook(payload);
    if (!payment) {
      throw new NotFoundError('Pagamento referenciado no webhook não foi encontrado.');
    }

    const mappedStatus = PagsmilePaymentGateway.mapStatus(payload.trade_status);
    const eventKey =
      payload.event_id ??
      `${payment.externalId ?? payment.orderId}:${payload.trade_status.toUpperCase()}`;

    const existingEvent = await prisma.webhookEvent.findUnique({
      where: { eventKey },
    });

    if (existingEvent) {
      logger.info({ eventKey }, 'Webhook duplicado ignorado com segurança (idempotência)');
      return { processed: true, duplicate: true, eventKey };
    }

    const nextOrderStatus = mapPaymentStatusToOrderStatus(mappedStatus);
    assertPaymentTransition(payment.status, mappedStatus);
    assertOrderTransition(payment.order.status, nextOrderStatus);

    await prisma.$transaction(async (tx) => {
      await tx.webhookEvent.create({
        data: {
          provider: payment.provider,
          eventKey,
          externalPaymentId: payment.externalId,
          eventType: payload.trade_status.toUpperCase(),
          payload: payload as Prisma.InputJsonValue,
          processed: true,
          processedAt: new Date(),
        },
      });

      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: mappedStatus,
          paidAt: mappedStatus === PaymentStatus.PAID ? new Date() : payment.paidAt,
          failureReason:
            mappedStatus === PaymentStatus.FAILED
              ? payload.failure_reason || 'Pagamento recusado pela gateway.'
              : payment.failureReason,
        },
      });

      await tx.order.update({
        where: { id: payment.orderId },
        data: { status: nextOrderStatus },
      });
    });

    return {
      processed: true,
      duplicate: false,
      eventKey,
      paymentStatus: mappedStatus,
      orderStatus: nextOrderStatus,
    };
  }

  private verifyWebhookSecret(providedSecret?: string): void {
    if (!providedSecret) {
      throw new UnauthorizedError('Cabeçalho x-webhook-secret ausente.');
    }

    const expectedBuf = Buffer.from(env.PAGSMILE_WEBHOOK_SECRET);
    const providedBuf = Buffer.from(providedSecret);

    // timingSafeEqual mitiga ataques de temporização (timing attacks)
    const isValid =
      expectedBuf.length === providedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, providedBuf);

    if (!isValid) {
      throw new UnauthorizedError('Assinatura/segredo do webhook inválido.');
    }
  }

  private async findPaymentForWebhook(payload: PagsmileWebhookDTO) {
    if (payload.trade_no) {
      const byExternalId = await prisma.payment.findUnique({
        where: { externalId: payload.trade_no },
        include: { order: true },
      });
      if (byExternalId) return byExternalId;
    }

    if (payload.out_trade_no) {
      const order = await prisma.order.findUnique({
        where: { orderNumber: payload.out_trade_no },
        include: {
          payments: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      });

      if (order && order.payments[0]) {
        return { ...order.payments[0], order };
      }
    }

    return null;
  }
}
