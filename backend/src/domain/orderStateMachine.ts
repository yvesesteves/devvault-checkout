import { OrderStatus, PaymentStatus } from '@prisma/client';
import { ConflictError } from './appErrors';

/**
 * Máquina de estados explícita para pedidos e pagamentos.
 * Bloqueia transições indevidas (ex.: aprovar pedido cancelado ou alterar pedido já pago).
 */
const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: [OrderStatus.AWAITING_PAYMENT, OrderStatus.FAILED, OrderStatus.CANCELLED],
  AWAITING_PAYMENT: [OrderStatus.PAID, OrderStatus.FAILED, OrderStatus.CANCELLED],
  FAILED: [OrderStatus.AWAITING_PAYMENT, OrderStatus.CANCELLED], // Permite nova tentativa de pagamento
  PAID: [], // Estado terminal
  CANCELLED: [], // Estado terminal
};

const PAYMENT_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  INITIATED: [
    PaymentStatus.PENDING,
    PaymentStatus.PAID,
    PaymentStatus.FAILED,
    PaymentStatus.CANCELLED,
  ],
  PENDING: [PaymentStatus.PAID, PaymentStatus.FAILED, PaymentStatus.CANCELLED],
  PAID: [], // Estado terminal
  FAILED: [], // Estado terminal
  CANCELLED: [], // Estado terminal
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  // Transição para o mesmo estado é tratada como idempotente
  if (from === to) return true;
  return ORDER_TRANSITIONS[from].includes(to);
}

export function assertOrderTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransitionOrder(from, to)) {
    throw new ConflictError(`Transição de status do pedido inválida: ${from} -> ${to}`);
  }
}

export function canTransitionPayment(from: PaymentStatus, to: PaymentStatus): boolean {
  if (from === to) return true;
  return PAYMENT_TRANSITIONS[from].includes(to);
}

export function assertPaymentTransition(from: PaymentStatus, to: PaymentStatus): void {
  if (!canTransitionPayment(from, to)) {
    throw new ConflictError(`Transição de status do pagamento inválida: ${from} -> ${to}`);
  }
}

/** Mantém o status do pedido sempre sincronizado com o resultado da transação de pagamento. */
export function mapPaymentStatusToOrderStatus(paymentStatus: PaymentStatus): OrderStatus {
  switch (paymentStatus) {
    case PaymentStatus.INITIATED:
    case PaymentStatus.PENDING:
      return OrderStatus.AWAITING_PAYMENT;
    case PaymentStatus.PAID:
      return OrderStatus.PAID;
    case PaymentStatus.FAILED:
      return OrderStatus.FAILED;
    case PaymentStatus.CANCELLED:
      return OrderStatus.CANCELLED;
  }
}
