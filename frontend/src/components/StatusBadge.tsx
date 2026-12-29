import { Ban, CheckCircle2, Clock, Sparkles, XCircle } from 'lucide-react';
import { OrderStatus, PaymentStatus } from '../types/api';

type AnyStatus = OrderStatus | PaymentStatus;

interface StatusConfig {
  label: string;
  classes: string;
  Icon: typeof Clock;
}

const STATUS_MAP: Record<AnyStatus, StatusConfig> = {
  INITIATED: {
    label: 'Pagamento iniciado',
    classes: 'border-sky-200 bg-sky-50 text-sky-800',
    Icon: Sparkles,
  },
  PENDING: {
    label: 'Pendente',
    classes: 'border-amber-200 bg-amber-50 text-amber-800',
    Icon: Clock,
  },
  AWAITING_PAYMENT: {
    label: 'Aguardando pagamento',
    classes: 'border-amber-200 bg-amber-50 text-amber-800',
    Icon: Clock,
  },
  PAID: {
    label: 'Pago / Aprovado',
    classes: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    Icon: CheckCircle2,
  },
  FAILED: {
    label: 'Falha no pagamento',
    classes: 'border-rose-200 bg-rose-50 text-rose-800',
    Icon: XCircle,
  },
  CANCELLED: {
    label: 'Cancelado',
    classes: 'border-slate-200 bg-slate-100 text-slate-700',
    Icon: Ban,
  },
};

interface StatusBadgeProps {
  status: AnyStatus;
  size?: 'sm' | 'md';
}

export function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const { label, classes, Icon } = STATUS_MAP[status];
  const sizeClasses = size === 'md' ? 'px-3 py-1 text-sm' : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${classes} ${sizeClasses}`}
    >
      <Icon className={size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
      <span>{label}</span>
    </span>
  );
}
