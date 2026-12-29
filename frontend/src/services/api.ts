import {
  CreateOrderPayload,
  GatewayMeta,
  HealthResponse,
  Order,
  OrderStatus,
  PaginationMeta,
  PaymentMethod,
  Product,
} from '../types/api';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:3001/api/v1'
).replace(/\/$/, '');

/** Erro tipado com código HTTP e detalhes de campo retornados pelo backend. */
export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    code = 'REQUEST_ERROR',
    details?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      payload?.error?.message || `Erro ao se comunicar com o servidor (HTTP ${response.status}).`;
    throw new ApiError(message, response.status, payload?.error?.code, payload?.error?.details);
  }

  return payload as T;
}

export const api = {
  getDocsUrl(): string {
    return API_BASE_URL.replace(/\/api\/v1$/, '/api-docs');
  },

  async getHealth(): Promise<HealthResponse> {
    return request<HealthResponse>('/health');
  },

  async listProducts(): Promise<Product[]> {
    const res = await request<{ data: Product[] }>('/products');
    return res.data;
  },

  async getProduct(idOrSlug: string): Promise<Product> {
    const res = await request<{ data: Product }>(`/products/${encodeURIComponent(idOrSlug)}`);
    return res.data;
  },

  /** Envia Idempotency-Key para garantir que cliques duplicados não gerem dois pedidos. */
  async createOrder(
    payload: CreateOrderPayload,
    idempotencyKey: string
  ): Promise<{ order: Order; gateway: GatewayMeta; replayed: boolean }> {
    const res = await request<{
      data: Order;
      meta: { gateway: GatewayMeta; replayed: boolean };
    }>('/orders', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(payload),
    });

    return {
      order: res.data,
      gateway: res.meta.gateway,
      replayed: res.meta.replayed,
    };
  },

  async listOrders(params?: {
    page?: number;
    limit?: number;
    status?: OrderStatus | '';
    email?: string;
  }): Promise<{ items: Order[]; pagination: PaginationMeta }> {
    const search = new URLSearchParams();
    if (params?.page) search.set('page', String(params.page));
    if (params?.limit) search.set('limit', String(params.limit));
    if (params?.status) search.set('status', params.status);
    if (params?.email?.trim()) search.set('email', params.email.trim());

    const query = search.toString() ? `?${search.toString()}` : '';
    const res = await request<{
      data: Order[];
      meta: { pagination: PaginationMeta };
    }>(`/orders${query}`);

    return {
      items: res.data,
      pagination: res.meta.pagination,
    };
  },

  async getOrder(id: string): Promise<{ order: Order; gateway: GatewayMeta }> {
    const res = await request<{ data: Order; meta: { gateway: GatewayMeta } }>(
      `/orders/${encodeURIComponent(id)}`
    );
    return { order: res.data, gateway: res.meta.gateway };
  },

  async syncOrder(id: string): Promise<{ order: Order; synced: boolean }> {
    const res = await request<{ data: Order; meta: { synced: boolean } }>(
      `/orders/${encodeURIComponent(id)}/sync`,
      { method: 'POST' }
    );
    return { order: res.data, synced: res.meta.synced };
  },

  async cancelOrder(id: string): Promise<Order> {
    const res = await request<{ data: Order }>(`/orders/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
    });
    return res.data;
  },

  async retryOrderPayment(id: string, paymentMethod?: PaymentMethod): Promise<Order> {
    const res = await request<{ data: Order }>(`/orders/${encodeURIComponent(id)}/retry`, {
      method: 'POST',
      body: JSON.stringify(paymentMethod ? { paymentMethod } : {}),
    });
    return res.data;
  },

  async simulateOrderPayment(
    id: string,
    status: 'PAID' | 'FAILED' | 'CANCELLED',
    failureReason?: string
  ): Promise<Order> {
    const res = await request<{ data: Order }>(`/orders/${encodeURIComponent(id)}/simulate`, {
      method: 'POST',
      body: JSON.stringify({ status, ...(failureReason ? { failureReason } : {}) }),
    });
    return res.data;
  },
};
