import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Info, MapPin, ShieldCheck, Truck, CreditCard } from 'lucide-react';
import type { StoreConfig } from '../../types/store';
import { formatCentsToBRL } from '../../utils/currency';
import { formatPaymentMethodLabel } from '../../services/whatsappService';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';

interface StoreHeaderProps {
  store: StoreConfig;
}

export function StoreHeader({ store }: StoreHeaderProps) {
  const [infoOpen, setInfoOpen] = useState(false);

  return (
    <>
      <header className="border-b-2 border-brand-primary bg-brand-dark text-white shadow-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <img
              src="/assets/logo-kitandellas-horizontal-fiel.png"
              alt={store.name}
              className="h-12 w-auto max-w-[200px] shrink-0 object-contain sm:h-14 sm:max-w-[250px]"
            />
            <h1 className="sr-only">{store.name}</h1>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="flex flex-col items-end">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  store.isOpen
                    ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                    : 'bg-brand-secondary/20 text-brand-secondary ring-1 ring-brand-secondary/40'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    store.isOpen ? 'bg-emerald-400' : 'bg-brand-secondary'
                  }`}
                />
                {store.isOpen ? 'Aberto' : 'Fechado'}
              </span>
              {store.openingHoursText && (
                <span className="mt-0.5 hidden text-[11px] text-white/75 sm:inline">
                  {store.openingHoursText}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setInfoOpen(true)}
              aria-label="Informações da loja"
              className="flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-semibold text-white ring-1 ring-white/15 transition hover:bg-brand-primary hover:ring-brand-primary"
            >
              <Info className="h-4 w-4" />
              <span className="hidden sm:inline">Sobre a loja</span>
            </button>
          </div>
        </div>
      </header>

      <Modal
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        title={store.name}
      >
        <div className="space-y-4 p-5 text-sm text-ink">
          <div className="flex items-center justify-between rounded-xl bg-brand-accent/50 p-3">
            <span className="font-semibold text-ink">Status atual</span>
            <Badge tone={store.isOpen ? 'success' : 'warning'}>
              {store.isOpen ? 'Aberto para pedidos' : 'Fechado'}
            </Badge>
          </div>

          <div className="space-y-3">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
              <div>
                <p className="font-semibold">Endereço</p>
                <p className="text-ink-muted">{store.address}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
              <div>
                <p className="font-semibold">Horário de funcionamento</p>
                <p className="text-ink-muted">
                  {store.openingHoursText || 'Consulte disponibilidade pelo WhatsApp.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
              <div>
                <p className="font-semibold">Entrega e retirada</p>
                <p className="text-ink-muted">
                  {[
                    store.deliveryEnabled
                      ? `Entrega (${
                          store.deliveryFee > 0
                            ? formatCentsToBRL(store.deliveryFee)
                            : 'a combinar / grátis'
                        })`
                      : null,
                    store.pickupEnabled ? 'Retirada no local' : null,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </p>
                {store.minOrderValue > 0 && (
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Pedido mínimo: {formatCentsToBRL(store.minOrderValue)}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
              <div>
                <p className="font-semibold">Formas de pagamento</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {store.paymentMethods.map((method) => (
                    <Badge key={method} tone="neutral">
                      {formatPaymentMethodLabel(method)}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-border-soft pt-3 text-xs text-ink-muted">
            <p className="font-medium text-ink">{store.legalName}</p>
            <p>CNPJ: {store.cnpj}</p>
            <Link
              to="/privacidade"
              onClick={() => setInfoOpen(false)}
              className="mt-2 inline-flex items-center gap-1.5 font-semibold text-brand-primary hover:underline"
            >
              <ShieldCheck className="h-4 w-4" />
              Política de Privacidade
            </Link>
          </div>
        </div>
      </Modal>
    </>
  );
}
