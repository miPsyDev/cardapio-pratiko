import { useState } from 'react';
import { MessageCircle, Printer } from 'lucide-react';
import {
  buildCustomerWhatsAppUrl,
  formatOrderStatusLabel,
  formatPaymentMethodLabel,
} from '../../services/whatsappService';
import type { Order, OrderStatus } from '../../types/order';
import { formatCentsToBRL } from '../../utils/currency';
import { formatPhoneBR } from '../../utils/normalize';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface OrderDetailModalProps {
  order: Order | null;
  onClose: () => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => Promise<void>;
}

const STATUS_OPTIONS: OrderStatus[] = [
  'pending',
  'preparing',
  'out_for_delivery',
  'completed',
  'cancelled',
];

export function OrderDetailModal({
  order,
  onClose,
  onUpdateStatus,
}: OrderDetailModalProps) {
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!order) return null;

  const handleStatusChange = async (nextStatus: OrderStatus) => {
    if (nextStatus === order.status || updating) return;
    setUpdating(true);
    setError(null);
    try {
      await onUpdateStatus(order.id, nextStatus);
    } catch {
      setError('Não foi possível atualizar o status do pedido.');
    } finally {
      setUpdating(false);
    }
  };

  const customerWhatsAppUrl = buildCustomerWhatsAppUrl(
    order.customerPhone,
    order,
  );

  return (
    <>
      <Modal
        open={Boolean(order)}
        onClose={onClose}
        title={`Pedido ${order.orderNumber}`}
        maxWidthClass="sm:max-w-xl"
      >
        <div className="no-print space-y-5 p-5 text-sm">
          <div className="grid grid-cols-1 gap-3 rounded-2xl bg-surface p-4 text-xs sm:grid-cols-2">
            <div>
              <p className="font-semibold text-ink-muted">Cliente</p>
              <p className="text-sm font-bold text-ink">{order.customerName}</p>
              <p className="text-ink-muted">
                {formatPhoneBR(order.customerPhone)}
              </p>
            </div>
            <div>
              <p className="font-semibold text-ink-muted">Modalidade</p>
              <p className="text-sm font-bold text-ink">
                {order.fulfillmentType === 'delivery'
                  ? 'Entrega'
                  : 'Retirada no balcão'}
              </p>
              {order.fulfillmentType === 'delivery' && (
                <p className="text-ink-muted">{order.deliveryAddress}</p>
              )}
            </div>
            <div>
              <p className="font-semibold text-ink-muted">Pagamento</p>
              <p className="font-bold text-ink">
                {formatPaymentMethodLabel(order.paymentMethod)}
              </p>
              {order.paymentStatus === 'paid' && (
                <p className="font-bold text-emerald-700">
                  Confirmado online (InfinitePay)
                </p>
              )}
              {order.paymentMethod === 'cash' && order.changeFor && (
                <p className="text-ink-muted">
                  Troco para {formatCentsToBRL(order.changeFor)}
                </p>
              )}
            </div>
            <div>
              <p className="font-semibold text-ink-muted">Recebido em</p>
              <p className="font-bold text-ink">
                {new Intl.DateTimeFormat('pt-BR', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                }).format(new Date(order.createdAt))}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold tracking-wide text-ink-muted uppercase">
              Itens do pedido
            </h3>
            <ul className="divide-y divide-border-soft rounded-2xl border border-border-soft bg-surface-card px-4">
              {order.items.map((item, idx) => (
                <li
                  key={`${item.productId}-${idx}`}
                  className="flex justify-between gap-3 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-ink">
                      {item.quantity}x {item.productName}
                      {item.variantName ? ` (${item.variantName})` : ''}
                    </p>
                    {item.notes && (
                      <p className="mt-0.5 text-amber-900 italic">
                        Obs.: {item.notes}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 font-bold text-ink">
                    {formatCentsToBRL(item.subtotal)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-1 rounded-2xl bg-surface p-3 text-xs">
            <div className="flex justify-between text-ink-muted">
              <span>Subtotal</span>
              <span>{formatCentsToBRL(order.subtotal)}</span>
            </div>
            {order.fulfillmentType === 'delivery' && (
              <div className="flex justify-between text-ink-muted">
                <span>Taxa de entrega</span>
                <span>{formatCentsToBRL(order.deliveryFee)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-border-soft pt-1.5 text-base font-extrabold text-ink">
              <span>Total</span>
              <span className="text-brand-primary">
                {formatCentsToBRL(order.total)}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold tracking-wide text-ink-muted uppercase">
              Atualizar status
            </h3>
            <div className="flex flex-wrap gap-2">
              {STATUS_OPTIONS.map((statusOption) => {
                const isCurrent = order.status === statusOption;
                return (
                  <button
                    key={statusOption}
                    type="button"
                    disabled={updating || isCurrent}
                    onClick={() => handleStatusChange(statusOption)}
                    className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-bold transition disabled:cursor-default ${
                      isCurrent
                        ? 'bg-brand-primary text-white ring-2 ring-brand-primary/30'
                        : 'border border-border-soft bg-surface text-ink hover:bg-brand-accent/40'
                    }`}
                  >
                    {formatOrderStatusLabel(statusOption)}
                  </button>
                );
              })}
            </div>
            {error && (
              <p className="text-xs font-semibold text-red-700">{error}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-border-soft pt-3">
            <a
              href={customerWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp do cliente
            </a>
            <Button
              variant="outline"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" />
              Imprimir comanda
            </Button>
          </div>
        </div>
      </Modal>

      {/* Comanda térmica dedicada para impressão (58mm/80mm) */}
      <div className="print-receipt hidden">
        <div className="border-b border-dashed border-black pb-2 text-center">
          <p className="font-bold">A KITANDELLAS LANCHONETE CASEIRA</p>
          <p>COMANDA {order.orderNumber}</p>
          <p>
            {new Intl.DateTimeFormat('pt-BR', {
              dateStyle: 'short',
              timeStyle: 'short',
            }).format(new Date(order.createdAt))}
          </p>
        </div>

        <div className="border-b border-dashed border-black py-2">
          <p>Cliente: {order.customerName}</p>
          <p>Tel: {formatPhoneBR(order.customerPhone)}</p>
          <p>
            Tipo:{' '}
            {order.fulfillmentType === 'delivery' ? 'ENTREGA' : 'RETIRADA'}
          </p>
          {order.fulfillmentType === 'delivery' && (
            <p>End: {order.deliveryAddress}</p>
          )}
        </div>

        <div className="border-b border-dashed border-black py-2">
          {order.items.map((item, idx) => (
            <div key={idx} className="mb-1">
              <p>
                {item.quantity}x {item.productName}
                {item.variantName ? ` (${item.variantName})` : ''} -{' '}
                {formatCentsToBRL(item.subtotal)}
              </p>
              {item.notes && <p>  Obs: {item.notes}</p>}
            </div>
          ))}
        </div>

        <div className="py-2">
          <p>Subtotal: {formatCentsToBRL(order.subtotal)}</p>
          {order.fulfillmentType === 'delivery' && (
            <p>Entrega: {formatCentsToBRL(order.deliveryFee)}</p>
          )}
          <p className="font-bold">TOTAL: {formatCentsToBRL(order.total)}</p>
          <p>Pagamento: {formatPaymentMethodLabel(order.paymentMethod)}</p>
          {order.paymentMethod === 'cash' && order.changeFor && (
            <p>Troco para: {formatCentsToBRL(order.changeFor)}</p>
          )}
        </div>
      </div>
    </>
  );
}
