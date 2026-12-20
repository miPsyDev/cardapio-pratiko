import { Clock, MapPin, Store, Truck } from 'lucide-react';
import {
  formatOrderStatusLabel,
  formatPaymentMethodLabel,
} from '../../services/whatsappService';
import type { Order, OrderStatus } from '../../types/order';
import { formatCentsToBRL } from '../../utils/currency';
import { Badge } from '../ui/Badge';

interface OrderCardProps {
  order: Order;
  onSelect: (order: Order) => void;
}

const statusToneMap: Record<
  OrderStatus,
  'warning' | 'brand' | 'neutral' | 'success' | 'danger'
> = {
  pending: 'warning',
  preparing: 'brand',
  out_for_delivery: 'neutral',
  completed: 'success',
  cancelled: 'danger',
};

function formatOrderTime(timestamp: number): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function OrderCard({ order, onSelect }: OrderCardProps) {
  const totalItems = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <article
      onClick={() => onSelect(order)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(order);
        }
      }}
      className={`cursor-pointer rounded-2xl border p-4 transition hover:shadow-md ${
        order.status === 'pending'
          ? 'border-amber-400 bg-amber-50/40'
          : 'border-border-soft bg-surface-card'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-sm font-extrabold text-brand-primary">
            {order.orderNumber}
          </span>
          <h2 className="text-base font-bold text-ink">{order.customerName}</h2>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge tone={statusToneMap[order.status]}>
            {formatOrderStatusLabel(order.status)}
          </Badge>
          {order.paymentStatus === 'paid' && (
            <Badge tone="success">Pago online</Badge>
          )}
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" />
          {formatOrderTime(order.createdAt)}
        </span>
        <span className="inline-flex items-center gap-1">
          {order.fulfillmentType === 'delivery' ? (
            <>
              <Truck className="h-3.5 w-3.5 text-brand-primary" />
              Entrega
            </>
          ) : (
            <>
              <Store className="h-3.5 w-3.5 text-brand-primary" />
              Retirada
            </>
          )}
        </span>
        <span>{formatPaymentMethodLabel(order.paymentMethod)}</span>
      </div>

      {order.fulfillmentType === 'delivery' && order.deliveryAddress && (
        <p className="mt-2 flex items-start gap-1 text-xs text-ink-muted">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="line-clamp-1">{order.deliveryAddress}</span>
        </p>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-border-soft pt-2.5 text-sm">
        <span className="text-xs font-medium text-ink-muted">
          {totalItems} {totalItems === 1 ? 'item' : 'itens'}
        </span>
        <span className="font-extrabold text-ink">
          {formatCentsToBRL(order.total)}
        </span>
      </div>
    </article>
  );
}
