import {
  ExternalLink,
  FlaskConical,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { ReactNode, useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { api } from '../services/api';
import { HealthResponse } from '../types/api';

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getHealth()
      .then((data) => {
        if (active) setHealth(data);
      })
      .catch(() => {
        // Silencioso no header; erros de API são exibidos nas páginas principais
      });
    return () => {
      active = false;
    };
  }, []);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-sky-50 text-blue-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;


  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <img
              src="/img/dev-icon.png"
              alt="Logo DevVault"
              className="h-9 w-9 rounded-full object-contain shadow-sm"
            />
            <div>
              <span className="block text-base font-bold leading-tight text-slate-900">
                DevVault
              </span>
              <span className="block text-xs text-slate-500">Produtos Digitais</span>
            </div>
          </Link>


          <nav aria-label="Navegação principal" className="flex items-center gap-1 sm:gap-2">
            <NavLink to="/" end className={navLinkClass}>
              <ShoppingBag className="h-4 w-4" />
              <span>Catálogo</span>
            </NavLink>
            <NavLink to="/orders" className={navLinkClass}>
              <ReceiptText className="h-4 w-4" />
              <span>Pedidos</span>
            </NavLink>
            <a
              href={api.getDocsUrl()}
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:inline-flex"
            >
              <span>API Docs</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </nav>

          {health && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                health.isSimulated
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
              title="Provedor de pagamento ativo no backend"
            >
              {health.isSimulated ? (
                <>
                  <FlaskConical className="h-3.5 w-3.5" />
                  <span>Gateway: Modo Simulado</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Gateway: {health.paymentProvider} Sandbox</span>
                </>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>DevVault Checkout Platform — Aplicação Full Stack em Node.js, PostgreSQL e React.</p>
          <p className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>Ambiente de testes — nenhuma cobrança real é processada.</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
