import { PaymentMethod, PaymentProvider, PaymentStatus } from '@prisma/client';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { BadGatewayError } from '../domain/appErrors';
import {
  CreatePaymentInput,
  GatewayPaymentResult,
  PaymentGateway,
} from './paymentGateway.interface';

interface PagsmileCreateResponse {
  code?: string;
  msg?: string;
  sub_msg?: string;
  trade_no?: string;
  out_trade_no?: string;
  trade_status?: string;
  web_url?: string;
  qr_code?: string;
  [key: string]: unknown;
}

/**
 * Integração server-side com a API Sandbox da Pagsmile.
 * Todas as credenciais permanecem restritas ao backend via variáveis de ambiente.
 */
export class PagsmilePaymentGateway implements PaymentGateway {
  public readonly provider = PaymentProvider.PAGSMILE;
  public readonly isSimulated = false;

  private getAuthHeader(): string {
    const credentials = Buffer.from(
      `${env.PAGSMILE_APP_ID}:${env.PAGSMILE_SECURITY_KEY}`
    ).toString('base64');
    return `Basic ${credentials}`;
  }

  private mapMethod(method: PaymentMethod): string {
    switch (method) {
      case PaymentMethod.PIX:
        return 'PIX';
      case PaymentMethod.CREDIT_CARD:
        return 'CreditCard';
      case PaymentMethod.BOLETO:
        return 'Boleto';
    }
  }

  /** Normaliza os códigos de status da Pagsmile para o enum interno de domínio. */
  public static mapStatus(rawStatus?: string): PaymentStatus {
    const normalized = (rawStatus ?? '').toUpperCase();
    switch (normalized) {
      case 'SUCCESS':
      case 'PAID':
      case 'COMPLETED':
        return PaymentStatus.PAID;
      case 'INITIAL':
        return PaymentStatus.INITIATED;
      case 'PROCESSING':
      case 'PENDING':
      case 'WAIT_BUYER_PAY':
        return PaymentStatus.PENDING;
      case 'CANCEL':
      case 'CANCELLED':
      case 'EXPIRED':
      case 'CLOSED':
        return PaymentStatus.CANCELLED;
      case 'REFUSED':
      case 'FAILED':
      case 'FAIL':
        return PaymentStatus.FAILED;
      default:
        return PaymentStatus.PENDING;
    }
  }

  public async createPayment(input: CreatePaymentInput): Promise<GatewayPaymentResult> {
    const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const cleanDoc = input.customer.document.replace(/\D/g, '');

    const payload = {
      app_id: env.PAGSMILE_APP_ID,
      out_trade_no: input.orderNumber,
      method: this.mapMethod(input.method),
      order_amount: (input.amountCents / 100).toFixed(2),
      order_currency: input.currency,
      subject: input.productName.slice(0, 120),
      content: `Pedido ${input.orderNumber} - DevVault`,
      trade_type: 'WEB',
      timestamp,
      notify_url: `${env.APP_BASE_URL}/api/v1/webhooks/pagsmile`,
      return_url: `${env.FRONTEND_BASE_URL}/orders/${input.orderId}`,
      customer: {
        identify: {
          type: cleanDoc.length === 14 ? 'CNPJ' : 'CPF',
          number: cleanDoc,
        },
        name: input.customer.name,
        email: input.customer.email,
        phone: input.customer.phone?.replace(/\D/g, '') || undefined,
      },
    };

    try {
      // Timeout explícito evita requisições presas em caso de instabilidade no Sandbox
      const response = await fetch(`${env.PAGSMILE_BASE_URL}/trade/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: this.getAuthHeader(),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });

      const data = (await response.json()) as PagsmileCreateResponse;

      // Na API Pagsmile, "10000" indica operação aceita com sucesso
      if (!response.ok || (data.code && data.code !== '10000')) {
        logger.warn({ status: response.status, code: data.code }, 'Pagsmile recusou a criação');
        throw new BadGatewayError(
          data.sub_msg || data.msg || 'Erro ao iniciar pagamento na gateway Pagsmile',
          { gatewayCode: data.code }
        );
      }

      return {
        provider: this.provider,
        externalId: data.trade_no || input.orderNumber,
        status: PagsmilePaymentGateway.mapStatus(data.trade_status || 'PROCESSING'),
        checkoutUrl: data.web_url,
        qrCodeText: data.qr_code,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        rawResponse: data as Record<string, unknown>,
      };
    } catch (error) {
      if (error instanceof BadGatewayError) throw error;
      logger.error({ err: error }, 'Falha de comunicação com Pagsmile Sandbox');
      throw new BadGatewayError('Não foi possível conectar ao Sandbox da Pagsmile.');
    }
  }

  public async getPaymentStatus(
    externalId: string,
    orderNumber?: string
  ): Promise<GatewayPaymentResult> {
    const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);

    const payload = {
      app_id: env.PAGSMILE_APP_ID,
      trade_no: externalId,
      out_trade_no: orderNumber,
      timestamp,
    };

    try {
      const response = await fetch(`${env.PAGSMILE_BASE_URL}/trade/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: this.getAuthHeader(),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });

      const data = (await response.json()) as PagsmileCreateResponse;

      if (!response.ok || (data.code && data.code !== '10000')) {
        throw new BadGatewayError(
          data.sub_msg || data.msg || 'Erro ao consultar status na Pagsmile',
          { gatewayCode: data.code }
        );
      }

      return {
        provider: this.provider,
        externalId: data.trade_no || externalId,
        status: PagsmilePaymentGateway.mapStatus(data.trade_status),
        checkoutUrl: data.web_url,
        qrCodeText: data.qr_code,
        rawResponse: data as Record<string, unknown>,
      };
    } catch (error) {
      if (error instanceof BadGatewayError) throw error;
      logger.error({ err: error }, 'Falha ao consultar transação na Pagsmile Sandbox');
      throw new BadGatewayError('Não foi possível consultar a transação na Pagsmile.');
    }
  }
}
