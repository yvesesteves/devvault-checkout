/** Contratos tipados que espelham as respostas da API REST da DevVault. */

export type OrderStatus = 'PENDING' | 'AWAITING_PAYMENT' | 'PAID' | 'FAILED' | 'CANCELLED';
export type PaymentStatus = 'INITIATED' | 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED';
export type PaymentMethod = 'PIX' | 'CREDIT_CARD' | 'BOLETO';
export type PaymentProvider = 'PAGSMILE' | 'MOCK';

export interface Product {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  priceCents: number;
  currency: string;
  imageUrl: string;
  features: string[];
  active: boolean;
}

export interface Payment {
  id: string;
  orderId: string;
  provider: PaymentProvider;
  method: PaymentMethod;
  externalId: string | null;
  status: PaymentStatus;
  amountCents: number;
  currency: string;
  checkoutUrl: string | null;
  qrCodeText: string | null;
  failureReason: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  productId: string;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
  currency: string;
  status: OrderStatus;
  customerName: string;
  customerEmail: string;
  customerDocument: string;
  customerPhone: string | null;
  createdAt: string;
  updatedAt: string;
  product: Product;
  payments: Payment[];
}

export interface GatewayMeta {
  provider: PaymentProvider;
  isSimulated: boolean;
}

export interface HealthResponse {
  status: string;
  database: string;
  paymentProvider: PaymentProvider;
  isSimulated: boolean;
  timestamp: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CreateOrderPayload {
  productId: string;
  quantity: number;
  paymentMethod: PaymentMethod;
  customer: {
    name: string;
    email: string;
    document: string;
    phone?: string;
  };
}
