import { OrderStatus, PaymentMethod, PaymentStatus } from '@prisma/client';
import { z } from 'zod';

/** Valida CPF (11 dígitos) ou CNPJ (14 dígitos), bloqueando sequências repetidas como 11111111111. */
const documentSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/\D/g, ''))
  .refine((digits) => digits.length === 11 || digits.length === 14, {
    message: 'Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido',
  })
  .refine((digits) => !/^(\d)\1+$/.test(digits), {
    message: 'Documento inválido',
  });

export const createOrderSchema = z.object({
  productId: z.string().uuid('productId deve ser um UUID válido'),
  quantity: z.coerce.number().int().min(1, 'Quantidade mínima é 1').max(10, 'Máximo de 10 unidades'),
  paymentMethod: z.nativeEnum(PaymentMethod, {
    errorMap: () => ({ message: 'Método de pagamento inválido (use PIX, CREDIT_CARD ou BOLETO)' }),
  }),
  customer: z.object({
    name: z.string().trim().min(3, 'Nome completo deve ter ao menos 3 caracteres').max(120),
    email: z.string().trim().toLowerCase().email('E-mail inválido'),
    document: documentSchema,
    phone: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val ? val.replace(/\D/g, '') : undefined))
      .refine((digits) => !digits || (digits.length >= 10 && digits.length <= 13), {
        message: 'Telefone deve conter entre 10 e 13 dígitos com DDD',
      }),
  }),
});

export const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.nativeEnum(OrderStatus).optional(),
  email: z.string().trim().toLowerCase().optional(),
});

export const uuidParamSchema = z.object({
  id: z.string().uuid('ID do pedido deve ser um UUID válido'),
});

export const retryPaymentSchema = z.object({
  paymentMethod: z.nativeEnum(PaymentMethod).optional(),
});

export const simulatePaymentSchema = z.object({
  status: z.enum([PaymentStatus.PAID, PaymentStatus.FAILED, PaymentStatus.CANCELLED]),
  failureReason: z.string().trim().max(255).optional(),
});

export const pagsmileWebhookSchema = z
  .object({
    event_id: z.string().trim().min(1).optional(),
    trade_no: z.string().trim().min(1).optional(),
    out_trade_no: z.string().trim().min(1).optional(),
    trade_status: z.string().trim().min(1, 'trade_status é obrigatório'),
    failure_reason: z.string().trim().max(255).optional(),
  })
  .refine((data) => Boolean(data.trade_no || data.out_trade_no), {
    message: 'Webhook deve informar trade_no ou out_trade_no',
  });

export type CreateOrderDTO = z.infer<typeof createOrderSchema>;
export type ListOrdersQueryDTO = z.infer<typeof listOrdersQuerySchema>;
export type SimulatePaymentDTO = z.infer<typeof simulatePaymentSchema>;
export type PagsmileWebhookDTO = z.infer<typeof pagsmileWebhookSchema>;
