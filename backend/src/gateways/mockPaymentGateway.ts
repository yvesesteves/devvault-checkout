import crypto from 'node:crypto';
import { PaymentMethod, PaymentProvider, PaymentStatus } from '@prisma/client';
import { env } from '../config/env';
import {
  CreatePaymentInput,
  GatewayPaymentResult,
  PaymentGateway,
} from './paymentGateway.interface';

/**
 * Provedor simulado para testes locais sem dependência de credenciais externas.
 * Implementa o mesmo contrato da Pagsmile e expõe `isSimulated = true` para transparência na UI.
 */
export class MockPaymentGateway implements PaymentGateway {
  public readonly provider = PaymentProvider.MOCK;
  public readonly isSimulated = true;

  public async createPayment(input: CreatePaymentInput): Promise<GatewayPaymentResult> {
    const suffix = crypto.randomBytes(6).toString('hex').toUpperCase();
    const externalId = `MOCK-PAY-${suffix}`;
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    // Gera payload PIX fictício apenas quando o método escolhido for PIX
    const qrCodeText =
      input.method === PaymentMethod.PIX
        ? `00020126580014BR.GOV.BCB.PIX0136devvault-sandbox-${suffix}5204000053039865406${(
            input.amountCents / 100
          ).toFixed(2)}5802BR5914DEVVAULT STORE6009SAO PAULO62070503***6304MOCK`
        : undefined;

    const checkoutUrl = `${env.FRONTEND_BASE_URL}/orders/${input.orderId}`;

    return {
      provider: this.provider,
      externalId,
      status: PaymentStatus.PENDING,
      checkoutUrl,
      qrCodeText,
      expiresAt,
      rawResponse: {
        simulated: true,
        mode: 'MOCK_SANDBOX',
        externalId,
        orderNumber: input.orderNumber,
        amountCents: input.amountCents,
        method: input.method,
        createdAt: new Date().toISOString(),
      },
    };
  }

  public async getPaymentStatus(externalId: string): Promise<GatewayPaymentResult> {
    return {
      provider: this.provider,
      externalId,
      status: PaymentStatus.PENDING,
      rawResponse: {
        simulated: true,
        externalId,
        note: 'No modo mock, o estado é controlado pelo endpoint de simulação ou webhook.',
      },
    };
  }
}
