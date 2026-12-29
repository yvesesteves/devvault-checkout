import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FlaskConical,
  RefreshCw,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { ApiError, api } from '../services/api';
import { Order, PaymentMethod } from '../types/api';
import { formatCurrency, formatDateTime, getPaymentMethodLabel } from '../utils/formatters';

interface LocationState {
  justCreated?: boolean;
}

export function OrderStatusPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const state = (location.state as LocationState | null) ?? null;

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'info' | 'error'; text: string } | null>(
    state?.justCreated
      ? {
          type: 'info',
          text: 'Pagamento iniciado com sucesso! Acompanhe abaixo a confirmação da transação.',
        }
      : null
  );
  const [copiedPix, setCopiedPix] = useState(false);
  const [retryMethod, setRetryMethod] = useState<PaymentMethod>('PIX');

  const fetchOrder = useCallback(
    async (silent = false) => {
      if (!id) return;
      if (!silent) setLoading(true);
      setError(null);
      try {
        const res = await api.getOrder(id);
        setOrder(res.order);
        if (res.order.payments[0]?.method) {
          setRetryMethod(res.order.payments[0].method);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Não foi possível carregar o pedido.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    void fetchOrder();
  }, [fetchOrder]);

  // Atualiza automaticamente enquanto o pedido aguarda confirmação na gateway real
  useEffect(() => {
    if (!order || order.status !== 'AWAITING_PAYMENT') return;
    const latest = order.payments[0];
    if (!latest || latest.provider === 'MOCK') return;

    const timer = window.setInterval(() => {
      void fetchOrder(true);
    }, 10000);

    return () => window.clearInterval(timer);
  }, [order, fetchOrder]);

  const runAction = async (
    actionKey: string,
    executor: () => Promise<Order>,
    successMessage: string
  ) => {
    setActionLoading(actionKey);
    setFeedback(null);
    try {
      const updated = await executor();
      setOrder(updated);
      setFeedback({ type: 'info', text: successMessage });
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Não foi possível concluir a ação solicitada. Tente novamente.';
      setFeedback({ type: 'error', text: message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleCopyPix = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPix(true);
      window.setTimeout(() => setCopiedPix(false), 2500);
    } catch {
      setFeedback({ type: 'error', text: 'Não foi possível copiar o código PIX automaticamente.' });
    }
  };

    const handleDownloadLicense = () => {
    if (!order) return;

    const licenseKey = `DEVVAULT-${order.orderNumber}-${order.id.slice(0, 8).toUpperCase()}`;
    const lines = [
      '====================================================',
      '        DEVVAULT — COMPROVANTE E LICENÇA DIGITAL    ',
      '====================================================',
      `Pedido:        ${order.orderNumber}`,
      `Produto:       ${order.product.name} (${order.product.category})`,
      `Licenças:      ${order.quantity}`,
      `Valor Pago:    ${formatCurrency(order.totalCents, order.currency)}`,
      `Comprador:     ${order.customerName}`,
      `E-mail:        ${order.customerEmail}`,
      `Chave Acesso:  ${licenseKey}`,
      `Data/Hora:     ${formatDateTime(order.payments[0]?.paidAt ?? order.updatedAt)}`,
      '',
      'Itens incluídos:',
      ...order.product.features.map((feat) => `  - ${feat}`),
      '',
      'Obs.: Documento gerado em ambiente de testes (DevVault Checkout).',
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `licenca-${order.orderNumber.toLowerCase()}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    setFeedback({
      type: 'info',
      text: 'Comprovante e chave de acesso baixados com sucesso!',
    });
  };


  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="h-5 w-44 animate-pulse rounded bg-slate-200" />
        <div className="h-44 animate-pulse rounded-2xl bg-slate-200" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200 lg:col-span-7" />
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200 lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" />
        <h1 className="mt-3 text-xl font-bold text-slate-900">Pedido não encontrado</h1>
        <p className="mt-2 text-sm text-slate-600">
          {error || 'Verifique o identificador do pedido e tente novamente.'}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => void fetchOrder()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Tentar novamente</span>
          </button>
          <Link
            to="/orders"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <span>Ver pedidos</span>
          </Link>
        </div>
      </div>
    );
  }

  const latestPayment = order.payments[0] ?? null;
  const isWaiting = order.status === 'PENDING' || order.status === 'AWAITING_PAYMENT';
  const canSimulate = isWaiting && latestPayment?.provider === 'MOCK';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/orders"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-600"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Ir para histórico de pedidos</span>
        </Link>

        <button
          type="button"
          disabled={Boolean(actionLoading)}
          onClick={() =>
            void runAction(
              'sync',
              async () => (await api.syncOrder(order.id)).order,
              'Status do pedido verificado com o servidor.'
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${actionLoading === 'sync' ? 'animate-spin' : ''}`} />
          <span>Atualizar status</span>
        </button>
      </div>

      {/* Feedback de ação */}
      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-blue-200 bg-blue-50 text-blue-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Banner principal de estado (cobre Iniciado/Pendente, Sucesso, Falha e Cancelado) */}
      {isWaiting && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                {state?.justCreated ? (
                  <Sparkles className="h-6 w-6" />
                ) : (
                  <Clock className="h-6 w-6" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-bold text-amber-950">
                    {state?.justCreated
                      ? 'Pagamento iniciado — aguardando confirmação'
                      : 'Aguardando confirmação do pagamento'}
                  </h1>
                  <StatusBadge status={order.status} />
                </div>
                <p className="mt-1 text-sm text-amber-900/80">
                  Pedido <span className="font-mono font-semibold">{order.orderNumber}</span> criado
                  em {formatDateTime(order.createdAt)}. Conclua o pagamento para liberar seu acesso.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={Boolean(actionLoading)}
              onClick={() =>
                void runAction(
                  'cancel',
                  () => api.cancelOrder(order.id),
                  'Pedido cancelado com sucesso.'
                )
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-white px-4 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
            >
              <Ban className="h-4 w-4" />
              <span>Cancelar pedido</span>
            </button>
          </div>
        </section>
      )}

      {order.status === 'PAID' && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-bold text-emerald-950">
                    Pagamento aprovado com sucesso!
                  </h1>
                  <StatusBadge status={order.status} />
                </div>
                <p className="mt-1 text-sm text-emerald-900/80">
                  Pedido <span className="font-mono font-semibold">{order.orderNumber}</span>{' '}
                  confirmado
                  {latestPayment?.paidAt ? ` em ${formatDateTime(latestPayment.paidAt)}` : ''}. Seu
                  produto digital já está liberado para <strong>{order.customerEmail}</strong>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadLicense}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              <Download className="h-4 w-4" />
              <span>Baixar licença</span>
            </button>

          </div>
        </section>
      )}

      {order.status === 'FAILED' && (
        <section className="rounded-2xl border border-rose-200 bg-rose-50 p-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                <XCircle className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-bold text-rose-950">Não foi possível aprovar</h1>
                  <StatusBadge status={order.status} />
                </div>
                <p className="mt-1 text-sm text-rose-900/80">
                  {latestPayment?.failureReason ||
                    'A transação foi recusada pela gateway de pagamento.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Escolher método para nova tentativa"
                value={retryMethod}
                onChange={(e) => setRetryMethod(e.target.value as PaymentMethod)}
                className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm text-slate-800"
              >
                <option value="PIX">PIX</option>
                <option value="CREDIT_CARD">Cartão de Crédito</option>
                <option value="BOLETO">Boleto</option>
              </select>
              <button
                type="button"
                disabled={Boolean(actionLoading)}
                onClick={() =>
                  void runAction(
                    'retry',
                    () => api.retryOrderPayment(order.id, retryMethod),
                    'Nova tentativa de pagamento gerada com sucesso!'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Tentar novamente</span>
              </button>
              <button
                type="button"
                disabled={Boolean(actionLoading)}
                onClick={() =>
                  void runAction(
                    'cancel',
                    () => api.cancelOrder(order.id),
                    'Pedido cancelado com sucesso.'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2 text-sm font-medium text-rose-900 hover:bg-rose-100 disabled:opacity-50"
              >
                <span>Cancelar</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {order.status === 'CANCELLED' && (
        <section className="rounded-2xl border border-slate-200 bg-slate-100 p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700">
                <Ban className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-bold text-slate-900">Pedido cancelado</h1>
                  <StatusBadge status={order.status} />
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  O pedido <span className="font-mono font-semibold">{order.orderNumber}</span> foi
                  encerrado e não pode mais ser aprovado.
                </p>
              </div>
            </div>

            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <span>Fazer nova compra</span>
            </Link>
          </div>
        </section>
      )}

      {/* Painel explícito de simulação (visível apenas no modo MOCK) */}
      {canSimulate && (
        <section className="rounded-2xl border-2 border-dashed border-amber-300 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="flex-1">
              <h2 className="text-base font-bold text-slate-900">
                Painel de Simulação (Gateway em modo MOCK)
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Como o backend está configurado com{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                  PAYMENT_PROVIDER=mock
                </code>
                , utilize os botões abaixo para simular o retorno da gateway e validar cada transição
                da máquina de estados:
              </p>

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={Boolean(actionLoading)}
                  onClick={() =>
                    void runAction(
                      'sim-paid',
                      () => api.simulateOrderPayment(order.id, 'PAID'),
                      'Simulação aplicada: pagamento aprovado!'
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Simular Aprovação (PAID)</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(actionLoading)}
                  onClick={() =>
                    void runAction(
                      'sim-failed',
                      () =>
                        api.simulateOrderPayment(
                          order.id,
                          'FAILED',
                          'Pagamento recusado pelo emissor (simulação).'
                        ),
                      'Simulação aplicada: falha no pagamento registrada.'
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Simular Falha (FAILED)</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(actionLoading)}
                  onClick={() =>
                    void runAction(
                      'sim-cancel',
                      () => api.simulateOrderPayment(order.id, 'CANCELLED'),
                      'Simulação aplicada: pagamento cancelado.'
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <Ban className="h-4 w-4" />
                  <span>Simular Cancelamento</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Detalhes da transação e do pedido */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* Instruções de pagamento PIX / link externo */}
          {isWaiting && latestPayment && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">Dados para pagamento</h2>
              <p className="mt-1 text-sm text-slate-600">
                Método escolhido:{' '}
                <strong>{getPaymentMethodLabel(latestPayment.method)}</strong> • Provedor:{' '}
                <strong>{latestPayment.provider}</strong>
              </p>

              {latestPayment.qrCodeText && (
                <div className="mt-4 space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Código PIX Copia e Cola
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      readOnly
                      value={latestPayment.qrCodeText}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopyPix(latestPayment.qrCodeText!)}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      {copiedPix ? (
                        <>
                          <Check className="h-4 w-4" />
                          <span>Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" />
                          <span>Copiar PIX</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {latestPayment.provider === 'PAGSMILE' && latestPayment.checkoutUrl && (
                <a
                  href={latestPayment.checkoutUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <span>Abrir checkout Pagsmile Sandbox</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
            </div>
          )}

          {/* Bloco de acesso liberado quando PAID */}
          {order.status === 'PAID' && (
            <div
              id="acesso-digital"
              className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm"
            >
              <h2 className="text-base font-bold text-slate-900">Conteúdo liberado</h2>
              <p className="mt-1 text-sm text-slate-600">
                Licença digital registrada para <strong>{order.customerName}</strong> (
                {order.quantity} {order.quantity === 1 ? 'licença' : 'licenças'}).
              </p>
              <ul className="mt-4 space-y-2 text-sm text-slate-700">
                {order.product.features.map((feat) => (
                  <li key={feat} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Histórico de transações do pedido */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              Tentativas de pagamento ({order.payments.length})
            </h2>
            <div className="mt-4 space-y-3">
              {order.payments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-0.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {getPaymentMethodLabel(payment.method)}
                      </span>
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                        {payment.provider}
                      </span>
                    </div>
                    <p className="font-mono text-slate-500">
                      ID externo: {payment.externalId ?? '—'}
                    </p>
                    <p className="text-slate-500">Criado em {formatDateTime(payment.createdAt)}</p>
                    {payment.failureReason && (
                      <p className="text-rose-600">Motivo: {payment.failureReason}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <StatusBadge status={payment.status} />
                    <span className="text-sm font-bold text-slate-900">
                      {formatCurrency(payment.amountCents, payment.currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Resumo do comprador e produto */}
        <aside className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Resumo do pedido</h2>

            <div className="mt-4 flex gap-3">
              <img
                src={order.product.imageUrl}
                alt={order.product.name}
                className="h-16 w-16 shrink-0 rounded-xl object-cover"
              />
              <div>
                <span className="text-xs font-semibold text-blue-600">
                  {order.product.category}
                </span>
                <h3 className="text-sm font-bold text-slate-900">{order.product.name}</h3>
                <p className="text-xs text-slate-500">
                  {order.quantity}x {formatCurrency(order.unitPriceCents, order.currency)}
                </p>
              </div>
            </div>

            <dl className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Número do pedido</dt>
                <dd className="font-mono font-semibold text-slate-900">{order.orderNumber}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Comprador</dt>
                <dd className="font-medium text-slate-900">{order.customerName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">E-mail</dt>
                <dd className="text-slate-700">{order.customerEmail}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2.5 text-base font-bold">
                <dt className="text-slate-900">Total</dt>
                <dd className="text-slate-900">
                  {formatCurrency(order.totalCents, order.currency)}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
