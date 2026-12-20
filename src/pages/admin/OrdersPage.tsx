import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellOff, ClipboardList } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { OrderCard } from '../../components/admin/OrderCard';
import { OrderDetailModal } from '../../components/admin/OrderDetailModal';
import {
  subscribeAdminOrders,
  updateOrderStatus,
} from '../../services/orderService';
import { formatOrderStatusLabel } from '../../services/whatsappService';
import type { Order, OrderStatus } from '../../types/order';

type StatusFilter = 'all' | OrderStatus;

const FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'pending', label: 'Pendentes' },
  { value: 'preparing', label: 'Em preparo' },
  { value: 'out_for_delivery', label: 'Em entrega' },
  { value: 'completed', label: 'Concluídos' },
  { value: 'cancelled', label: 'Cancelados' },
];

function playNewOrderChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Browser bloqueou autoplay de áudio antes de interação
  }
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const knownOrderIdsRef = useRef<Set<string> | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  useEffect(() => {
    const unsubscribe = subscribeAdminOrders(
      (nextOrders) => {
        if (knownOrderIdsRef.current !== null) {
          const hasNewPending = nextOrders.some(
            (order) =>
              order.status === 'pending' &&
              !knownOrderIdsRef.current!.has(order.id),
          );
          if (hasNewPending && soundEnabledRef.current) {
            playNewOrderChime();
          }
        }
        knownOrderIdsRef.current = new Set(nextOrders.map((o) => o.id));
        setOrders(nextOrders);
        setLoading(false);
        setError(null);
      },
      () => {
        setError('Não foi possível ouvir os pedidos em tempo real.');
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, []);

  const filteredOrders = useMemo(() => {
    if (filter === 'all') return orders;
    return orders.filter((order) => order.status === filter);
  }, [orders, filter]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );

  const pendingCount = useMemo(
    () => orders.filter((o) => o.status === 'pending').length,
    [orders],
  );

  const handleUpdateStatus = async (orderId: string, status: OrderStatus) => {
    await updateOrderStatus(orderId, status);
  };

  return (
    <AdminLayout
      title={`Pedidos ${pendingCount > 0 ? `(${pendingCount} pendentes)` : ''}`}
      action={
        <button
          type="button"
          onClick={() => setSoundEnabled((v) => !v)}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border-soft bg-surface-card px-3 text-xs font-bold text-ink hover:bg-brand-accent/40"
        >
          {soundEnabled ? (
            <>
              <Bell className="h-4 w-4 text-brand-primary" />
              Alerta sonoro: ligado
            </>
          ) : (
            <>
              <BellOff className="h-4 w-4 text-ink-muted" />
              Alerta sonoro: desligado
            </>
          )}
        </button>
      }
    >
      <div className="no-print space-y-5">
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setFilter(item.value)}
              className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                filter === item.value
                  ? 'bg-brand-primary text-white'
                  : 'border border-border-soft bg-surface-card text-ink-muted hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {error && (
          <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-800">
            {error}
          </p>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-36 animate-pulse rounded-2xl bg-stone-200/80"
              />
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="rounded-3xl border border-border-soft bg-surface-card p-10 text-center">
            <ClipboardList className="mx-auto h-10 w-10 text-brand-secondary" />
            <p className="mt-3 text-sm font-bold text-ink">
              Nenhum pedido{' '}
              {filter === 'all'
                ? 'recebido ainda'
                : `com status "${formatOrderStatusLabel(filter)}"`}
              .
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Novos pedidos aparecerão aqui automaticamente em tempo real.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filteredOrders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                onSelect={(selected) => setSelectedOrderId(selected.id)}
              />
            ))}
          </div>
        )}
      </div>

      <OrderDetailModal
        order={selectedOrder}
        onClose={() => setSelectedOrderId(null)}
        onUpdateStatus={handleUpdateStatus}
      />
    </AdminLayout>
  );
}
