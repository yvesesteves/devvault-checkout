import { env } from '../config/env';
import { MockPaymentGateway } from './mockPaymentGateway';
import { PagsmilePaymentGateway } from './pagsmilePaymentGateway';
import { PaymentGateway } from './paymentGateway.interface';

/**
 * Factory que seleciona o adaptador de pagamento conforme PAYMENT_PROVIDER,
 * permitindo alternar entre Sandbox real e Mock sem alterar a camada de serviços.
 */
export function createPaymentGateway(): PaymentGateway {
  if (env.PAYMENT_PROVIDER === 'pagsmile') {
    return new PagsmilePaymentGateway();
  }
  return new MockPaymentGateway();
}
