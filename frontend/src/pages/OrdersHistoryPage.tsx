import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { api } from '../services/api';
import { Order, OrderStatus, PaginationMeta } from '../types/api';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export function OrdersHistoryPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 8,
    total: 0,
    totalPages: 1,
  });
  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [emailInput, setEmailInput] = useState('');
  const [appliedEmail, setAppliedEmail] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listOrders({
        page,
        limit: 8,
        status: statusFilter,
        email: appliedEmail,
      });
      setOrders(res.items);
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar histórico de pedidos.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, appliedEmail]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setAppliedEmail(emailInput);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Histórico de pedidos</h1>
          <p className="mt-1 text-sm text-slate-600">
            Consulte transações realizadas, filtre por status ou busque pelo e-mail do comprador.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchOrders()}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Atualizar</span>
        </button>
      </div>

      {/* Filtros */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="Filtrar por e-mail do comprador..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-500"
          />
        </div>

        <select
          aria-label="Filtrar por status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as OrderStatus | '');
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700"
        >
          <option value="">Todos os status</option>
          <option value="AWAITING_PAYMENT">Aguardando pagamento</option>
          <option value="PAID">Pago / Aprovado</option>
          <option value="FAILED">Falha no pagamento</option>
          <option value="CANCELLED">Cancelado</option>
          <option value="PENDING">Pendente</option>
        </select>

        <button
          type="submit"
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Filtrar
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-16 animate-pulse rounded-xl bg-slate-200" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <ShoppingBag className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-base font-bold text-slate-900">Nenhum pedido encontrado</h2>
          <p className="mt-1 text-sm text-slate-500">
            Explore o catálogo e realize uma compra de teste para acompanhar todo o fluxo aqui.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <span>Ir para o catálogo</span>
          </Link>
        </div>
      ) : (
        <>
          {/* Tabela responsiva (desktop) */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Pedido</th>
                  <th className="px-5 py-3.5">Produto</th>
                  <th className="px-5 py-3.5">Comprador</th>
                  <th className="px-5 py-3.5">Total</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <span className="block font-mono font-semibold text-slate-900">
                        {order.orderNumber}
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatDateTime(order.createdAt)}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span className="font-medium text-slate-900">{order.product.name}</span>
                      <span className="block text-xs text-slate-500">Qtd.: {order.quantity}</span>
                    </td>
                    <td className="px-5 py-4">
                      <span className="block text-slate-900">{order.customerName}</span>
                      <span className="text-xs text-slate-500">{order.customerEmail}</span>
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900">
                      {formatCurrency(order.totalCents, order.currency)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        to={`/orders/${order.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Detalhes</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cards empilhados (mobile) */}
          <div className="space-y-3 md:hidden">
            {orders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {order.orderNumber}
                    </span>
                    <p className="text-xs text-slate-500">{formatDateTime(order.createdAt)}</p>
                  </div>
                  <StatusBadge status={order.status} />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">{order.product.name}</p>
                <p className="text-xs text-slate-500">{order.customerEmail}</p>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-base font-bold text-slate-900">
                    {formatCurrency(order.totalCents, order.currency)}
                  </span>
                  <Link
                    to={`/orders/${order.id}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Ver detalhes</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Paginação */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
              <span className="text-slate-600">
                Página <strong>{pagination.page}</strong> de{' '}
                <strong>{pagination.totalPages}</strong> ({pagination.total} pedidos)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Anterior</span>
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <span>Próxima</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
