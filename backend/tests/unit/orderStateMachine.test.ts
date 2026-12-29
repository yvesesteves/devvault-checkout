import { OrderStatus, PaymentStatus } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { ConflictError } from '../../src/domain/appErrors';
import {
  assertOrderTransition,
  assertPaymentTransition,
  canTransitionOrder,
  mapPaymentStatusToOrderStatus,
} from '../../src/domain/orderStateMachine';
import { PagsmilePaymentGateway } from '../../src/gateways/pagsmilePaymentGateway';

describe('Order & Payment State Machine (Unit)', () => {
  it('permite transições válidas no ciclo de vida do pedido', () => {
    expect(canTransitionOrder(OrderStatus.PENDING, OrderStatus.AWAITING_PAYMENT)).toBe(true);
    expect(canTransitionOrder(OrderStatus.AWAITING_PAYMENT, OrderStatus.PAID)).toBe(true);
    expect(canTransitionOrder(OrderStatus.FAILED, OrderStatus.AWAITING_PAYMENT)).toBe(true);
    // Transição para o mesmo estado deve ser idempotente
    expect(canTransitionOrder(OrderStatus.PAID, OrderStatus.PAID)).toBe(true);
  });

  it('bloqueia transições proibidas a partir de estados terminais (PAID e CANCELLED)', () => {
    expect(() => assertOrderTransition(OrderStatus.PAID, OrderStatus.CANCELLED)).toThrow(
      ConflictError
    );
    expect(() => assertOrderTransition(OrderStatus.CANCELLED, OrderStatus.PAID)).toThrow(
      ConflictError
    );
    expect(() => assertPaymentTransition(PaymentStatus.CANCELLED, PaymentStatus.PAID)).toThrow(
      ConflictError
    );
    expect(() => assertPaymentTransition(PaymentStatus.PAID, PaymentStatus.FAILED)).toThrow(
      ConflictError
    );
  });

  it('mapeia corretamente todos os estados de pagamento para o estado do pedido', () => {
    expect(mapPaymentStatusToOrderStatus(PaymentStatus.INITIATED)).toBe(
      OrderStatus.AWAITING_PAYMENT
    );
    expect(mapPaymentStatusToOrderStatus(PaymentStatus.PENDING)).toBe(OrderStatus.AWAITING_PAYMENT);
    expect(mapPaymentStatusToOrderStatus(PaymentStatus.PAID)).toBe(OrderStatus.PAID);
    expect(mapPaymentStatusToOrderStatus(PaymentStatus.FAILED)).toBe(OrderStatus.FAILED);
    expect(mapPaymentStatusToOrderStatus(PaymentStatus.CANCELLED)).toBe(OrderStatus.CANCELLED);
  });

  it('normaliza corretamente os status retornados pela API da Pagsmile', () => {
    expect(PagsmilePaymentGateway.mapStatus('SUCCESS')).toBe(PaymentStatus.PAID);
    expect(PagsmilePaymentGateway.mapStatus('PROCESSING')).toBe(PaymentStatus.PENDING);
    expect(PagsmilePaymentGateway.mapStatus('REFUSED')).toBe(PaymentStatus.FAILED);
    expect(PagsmilePaymentGateway.mapStatus('EXPIRED')).toBe(PaymentStatus.CANCELLED);
  });
});
