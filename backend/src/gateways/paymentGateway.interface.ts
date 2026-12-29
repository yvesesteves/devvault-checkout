import { PaymentMethod, PaymentProvider, PaymentStatus } from '@prisma/client';

export interface CreatePaymentInput {
  orderId: string;
  orderNumber: string;
  amountCents: number;
  currency: string;
  method: PaymentMethod;
  productName: string;
  customer: {
    name: string;
    email: string;
    document: string;
    phone?: string | null;
  };
}

export interface GatewayPaymentResult {
  provider: PaymentProvider;
  externalId: string;
  status: PaymentStatus;
  checkoutUrl?: string;
  qrCodeText?: string;
  expiresAt?: Date;
  failureReason?: string;
  rawResponse: Record<string, unknown>;
}

/**
 * Contrato da camada de pagamentos (padrão Strategy/Adapter).
 * Desacopla as regras de negócio da gateway concreta (Pagsmile Sandbox ou Mock).
 */
export interface PaymentGateway {
  readonly provider: PaymentProvider;
  readonly isSimulated: boolean;
  createPayment(input: CreatePaymentInput): Promise<GatewayPaymentResult>;
  getPaymentStatus(externalId: string, orderNumber?: string): Promise<GatewayPaymentResult>;
}
