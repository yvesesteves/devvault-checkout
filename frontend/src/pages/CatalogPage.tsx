import { AlertCircle, ArrowRight, Check, RefreshCw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { Product } from '../types/api';
import { formatCurrency } from '../utils/formatters';

export function CatalogPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listProducts();
      setProducts(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível carregar o catálogo de produtos.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category)));
    return ['Todos', ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'Todos') return products;
    return products.filter((p) => p.category === selectedCategory);
  }, [products, selectedCategory]);

  return (
    <div className="space-y-8">
      {/* Hero */}
       <section className="rounded-2xl bg-gradient-to-br from-blue-700 via-cyan-600 to-teal-500 p-6 text-white shadow-sm sm:p-10">
        <div className="max-w-2xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-cyan-50 backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Acesso imediato após confirmação do pagamento</span>
          </span>
          <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">
            Conteúdo técnico de alto impacto para acelerar sua evolução em engenharia de software
          </h1>
          <p className="text-sm leading-relaxed text-sky-50 sm:text-base">
            Escolha um e-book, template, curso ou mentoria e conclua o checkout em segundos com
            acompanhamento em tempo real do estado da transação.
          </p>
        </div>
      </section>


      {/* Filtro de categorias */}
      {!loading && !error && products.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoria">
            {categories.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                    className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-sm'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}

                >
                  {category}
                </button>
              );
            })}
          </div>
          <p className="text-sm text-slate-500">
            {filteredProducts.length}{' '}
            {filteredProducts.length === 1 ? 'produto disponível' : 'produtos disponíveis'}
          </p>
        </div>
      )}

      {/* Estado de erro */}
      {error && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-900 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <h2 className="font-semibold">Erro ao carregar produtos</h2>
              <p className="text-sm text-rose-700">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchProducts()}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rose-700"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Tentar novamente</span>
          </button>
        </div>
      )}

      {/* Estado de carregamento (Skeletons) */}
      {loading && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="h-44 animate-pulse bg-slate-200" />
              <div className="space-y-3 p-5">
                <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
                <div className="h-6 w-3/4 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-full animate-pulse rounded bg-slate-200" />
                <div className="h-10 w-full animate-pulse rounded-lg bg-slate-200" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Grid de produtos */}
      {!loading && !error && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => (
            <article
              key={product.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="relative h-44 overflow-hidden bg-slate-900">
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  loading="lazy"
                  className="h-full w-full object-cover opacity-90 transition-transform duration-300 hover:scale-105"
                />
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 shadow-sm">
                  {product.category}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <h2 className="text-lg font-bold text-slate-900">{product.name}</h2>
                <p className="mt-1 text-sm text-slate-600">{product.tagline}</p>

                <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
                  {product.features.slice(0, 3).map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto flex items-end justify-between border-t border-slate-100 pt-5">
                  <div>
                    <span className="block text-xs text-slate-500">Valor único</span>
                    <span className="text-xl font-bold text-slate-900">
                      {formatCurrency(product.priceCents, product.currency)}
                    </span>
                  </div>

                    <Link
                    to={`/checkout/${product.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
                  >
                    <span>Comprar</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>

                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
