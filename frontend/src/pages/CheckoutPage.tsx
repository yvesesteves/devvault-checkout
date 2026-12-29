import {
  AlertCircle,
  ArrowLeft,
  Barcode,
  CreditCard,
  Loader2,
  Lock,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, api } from '../services/api';
import { PaymentMethod, Product } from '../types/api';
import {
  formatCurrency,
  isValidDocument,
  maskDocument,
  maskPhone,
} from '../utils/formatters';

interface FormErrors {
  name?: string;
  email?: string;
  document?: string;
  phone?: string;
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const PAYMENT_OPTIONS: Array<{
  value: PaymentMethod;
  title: string;
  subtitle: string;
  Icon: typeof QrCode;
}> = [
  {
    value: 'PIX',
    title: 'PIX',
    subtitle: 'QR Code instantâneo com confirmação imediata',
    Icon: QrCode,
  },
  {
    value: 'CREDIT_CARD',
    title: 'Cartão de Crédito',
    subtitle: 'Checkout seguro pela gateway configurada',
    Icon: CreditCard,
  },
  {
    value: 'BOLETO',
    title: 'Boleto Bancário',
    subtitle: 'Compensação em ambiente de testes',
    Icon: Barcode,
  },
];

export function CheckoutPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const [product, setProduct] = useState<Product | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(true);
  const [productError, setProductError] = useState<string | null>(null);

  const [quantity, setQuantity] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('PIX');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [document, setDocument] = useState('');
  const [phone, setPhone] = useState('');

  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Mantém a mesma Idempotency-Key enquanto os dados não mudam, protegendo contra cliques duplos
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());
  const resetIdempotencyKey = () => {
    idempotencyKeyRef.current = generateIdempotencyKey();
  };

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoadingProduct(true);
    setProductError(null);

    api
      .getProduct(slug)
      .then((data) => {
        if (active) setProduct(data);
      })
      .catch((err) => {
        if (active) {
          setProductError(err instanceof Error ? err.message : 'Produto não encontrado.');
        }
      })
      .finally(() => {
        if (active) setLoadingProduct(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const validateForm = (): FormErrors => {
    const errors: FormErrors = {};

    if (name.trim().length < 3) {
      errors.name = 'Informe seu nome completo (mínimo 3 caracteres).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Informe um endereço de e-mail válido.';
    }
    if (!isValidDocument(document)) {
      errors.document = 'Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido.';
    }

    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length > 0 && (phoneDigits.length < 10 || phoneDigits.length > 13)) {
      errors.phone = 'Telefone deve conter DDD + número (10 ou 11 dígitos).';
    }

    return errors;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!product || submitting) return;

    const errors = validateForm();
    setFieldErrors(errors);
    setSubmitError(null);

    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const result = await api.createOrder(
        {
          productId: product.id,
          quantity,
          paymentMethod,
          customer: {
            name: name.trim(),
            email: email.trim(),
            document: document.replace(/\D/g, ''),
            phone: phone.replace(/\D/g, '') || undefined,
          },
        },
        idempotencyKeyRef.current
      );

      navigate(`/orders/${result.order.id}`, {
        state: { justCreated: true },
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
      } else {
        setSubmitError('Falha de comunicação ao iniciar o pagamento. Tente novamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingProduct) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="h-5 w-40 animate-pulse rounded bg-slate-200" />
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200 lg:col-span-7" />
          <div className="h-80 animate-pulse rounded-2xl bg-slate-200 lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (productError || !product) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
        <h1 className="mt-3 text-xl font-bold text-slate-900">Produto indisponível</h1>
        <p className="mt-2 text-sm text-slate-600">
          {productError || 'Não encontramos o item selecionado.'}
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar ao catálogo</span>
        </Link>
      </div>
    );
  }

  const totalCents = product.priceCents * quantity;

  return (
    <div className="space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-600"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Voltar para o catálogo</span>
      </Link>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Formulário de Checkout */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7"
        >
          <div>
            <h1 className="text-xl font-bold text-slate-900">Finalizar compra</h1>
            <p className="mt-1 text-sm text-slate-600">
              Preencha seus dados para iniciar o pagamento com segurança.
            </p>
          </div>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Dados do comprador */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              1. Dados do comprador
            </h2>

            <div>
              <label htmlFor="customer-name" className="block text-sm font-medium text-slate-700">
                Nome completo *
              </label>
              <input
                id="customer-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, name: undefined }));
                  resetIdempotencyKey();
                }}
                placeholder="Ex.: Ana Beatriz Silva"
                className={`mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm shadow-sm transition-colors ${
                  fieldErrors.name
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-slate-300 bg-white focus:border-blue-500'
                }`}
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="customer-email"
                  className="block text-sm font-medium text-slate-700"
                >
                  E-mail *
                </label>
                <input
                  id="customer-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    resetIdempotencyKey();
                  }}
                  placeholder="voce@exemplo.com"
                  className={`mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm shadow-sm transition-colors ${
                    fieldErrors.email
                      ? 'border-rose-400 bg-rose-50/40'
                      : 'border-slate-300 bg-white focus:border-blue-500'
                  }`}
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="customer-document"
                  className="block text-sm font-medium text-slate-700"
                >
                  CPF ou CNPJ *
                </label>
                <input
                  id="customer-document"
                  type="text"
                  inputMode="numeric"
                  value={document}
                  onChange={(e) => {
                    setDocument(maskDocument(e.target.value));
                    setFieldErrors((prev) => ({ ...prev, document: undefined }));
                    resetIdempotencyKey();
                  }}
                  placeholder="000.000.000-00"
                  className={`mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm shadow-sm transition-colors ${
                    fieldErrors.document
                      ? 'border-rose-400 bg-rose-50/40'
                      : 'border-slate-300 bg-white focus:border-blue-500'
                  }`}
                />
                {fieldErrors.document && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.document}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="customer-phone" className="block text-sm font-medium text-slate-700">
                Telefone / WhatsApp <span className="font-normal text-slate-400">(opcional)</span>
              </label>
              <input
                id="customer-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(maskPhone(e.target.value));
                  setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                  resetIdempotencyKey();
                }}
                placeholder="(11) 99999-8888"
                className={`mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm shadow-sm transition-colors ${
                  fieldErrors.phone
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-slate-300 bg-white focus:border-blue-500'
                }`}
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.phone}</p>
              )}
            </div>
          </div>

          {/* Método de pagamento */}
          <div className="space-y-3 border-t border-slate-100 pt-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              2. Forma de pagamento
            </h2>

            <div className="grid gap-3 sm:grid-cols-3">
              {PAYMENT_OPTIONS.map(({ value, title, subtitle, Icon }) => {
                const selected = paymentMethod === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(value);
                      resetIdempotencyKey();
                    }}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                      selected
                        ? 'border-blue-600 bg-blue-50/60 ring-1 ring-blue-600'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 ${selected ? 'text-blue-600' : 'text-slate-500'}`}
                    />
                    <span className="mt-2 text-sm font-semibold text-slate-900">{title}</span>
                    <span className="mt-0.5 text-xs text-slate-500">{subtitle}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Iniciando pagamento...</span>
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" />
                <span>Pagar {formatCurrency(totalCents, product.currency)}</span>
              </>
            )}
          </button>
        </form>

        {/* Resumo do pedido */}
        <aside className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Resumo do pedido
            </h2>

            <div className="mt-4 flex gap-4">
              <img
                src={product.imageUrl}
                alt={product.name}
                className="h-20 w-20 shrink-0 rounded-xl object-cover"
              />
              <div>
                <span className="text-xs font-semibold text-blue-600">{product.category}</span>
                <h3 className="font-bold text-slate-900">{product.name}</h3>
                <p className="mt-1 text-xs text-slate-500">{product.tagline}</p>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-600">{product.description}</p>

            {/* Quantidade de licenças */}
            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <span className="text-sm font-medium text-slate-700">Quantidade de licenças</span>
              <div className="inline-flex items-center rounded-lg border border-slate-200">
                <button
                  type="button"
                  aria-label="Diminuir quantidade"
                  onClick={() => {
                    setQuantity((q) => Math.max(1, q - 1));
                    resetIdempotencyKey();
                  }}
                  disabled={quantity <= 1}
                  className="p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[2.5rem] text-center text-sm font-semibold text-slate-900">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Aumentar quantidade"
                  onClick={() => {
                    setQuantity((q) => Math.min(10, q + 1));
                    resetIdempotencyKey();
                  }}
                  disabled={quantity >= 10}
                  className="p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Totais */}
            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Valor unitário</span>
                <span>{formatCurrency(product.priceCents, product.currency)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-slate-900">
                <span>Total</span>
                <span>{formatCurrency(totalCents, product.currency)}</span>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                O valor final é validado diretamente no backend e cada tentativa usa chave de
                idempotência para impedir cobranças duplicadas.
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
