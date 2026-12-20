import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
} from 'lucide-react';
import { PixPaymentSection } from '../../components/catalog/PixPaymentSection';
import { StoreFooter } from '../../components/catalog/StoreFooter';
import { StoreHeader } from '../../components/catalog/StoreHeader';
import { Button } from '../../components/ui/Button';
import {
  checkInfinitePayPaymentStatus,
  loadPendingInfinitePayOrder,
  savePendingInfinitePayOrder,
} from '../../services/infinitePayService';
import { DEFAULT_STORE_CONFIG } from '../../services/storeService';
import {
  buildOrderWhatsAppMessage,
  buildWhatsAppUrl,
  formatPaymentMethodLabel,
} from '../../services/whatsappService';
import type { Order, PixPaymentFlowStatus } from '../../types/order';
import type { StoreConfig } from '../../types/store';
import { copyTextWithFallback } from '../../utils/clipboard';
import { formatCentsToBRL } from '../../utils/currency';

interface ConfirmationLocationState {
  order?: Order;
  store?: StoreConfig;
  pixPaymentStatus?: PixPaymentFlowStatus;
}

export function OrderConfirmationPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const state = (location.state ?? {}) as ConfirmationLocationState;

  const returnedOrderNsu = searchParams.get('order_nsu');
  const returnedSlug = searchParams.get('slug');
  const returnedTransactionNsu = searchParams.get('transaction_nsu');

  const recoveredSession = useMemo(() => {
    if (state.order) return null;
    return loadPendingInfinitePayOrder(returnedOrderNsu);
  }, [state.order, returnedOrderNsu]);

  const [order, setOrder] = useState<Order | undefined>(
    state.order ?? recoveredSession?.order,
  );
  const store = state.store ?? recoveredSession?.store ?? DEFAULT_STORE_CONFIG;

  const [checkingPayment, setCheckingPayment] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const pixPaymentStatus = state.pixPaymentStatus;

  // Verifica status real no servidor ao retornar da InfinitePay (nunca confia apenas na URL)
  useEffect(() => {
    if (!order || order.paymentMethod !== 'infinitepay') return;
    if (order.paymentStatus === 'paid') return;

    const orderNsu = returnedOrderNsu || order.id;
    if (!orderNsu) return;

    let active = true;
    setCheckingPayment(true);

    checkInfinitePayPaymentStatus({
      orderNsu,
      slug: returnedSlug,
      transactionNsu: returnedTransactionNsu,
    })
      .then((result) => {
        if (!active || !result) return;
        const updatedOrder: Order = {
          ...order,
          paymentStatus: result.paymentStatus,
          ...(result.captureMethod
            ? { paymentCaptureMethod: result.captureMethod }
            : {}),
          ...(result.receiptUrl
            ? { paymentReceiptUrl: result.receiptUrl }
            : {}),
        };
        setOrder(updatedOrder);
        savePendingInfinitePayOrder(updatedOrder, store);
      })
      .catch(() => {
        // Mantém status atual pendente sem quebrar a tela de confirmação
      })
      .finally(() => {
        if (active) setCheckingPayment(false);
      });

    return () => {
      active = false;
    };
  }, [
    order,
    returnedOrderNsu,
    returnedSlug,
    returnedTransactionNsu,
    store,
  ]);

  const hasPixCard = Boolean(
    order && order.paymentMethod === 'pix' && store.pixKey.trim().length > 0,
  );

  if (!order) {
    return (
      <div className="flex min-h-dvh flex-col bg-surface">
        <StoreHeader store={store} />
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-12 text-center">
          <h1 className="text-lg font-extrabold text-ink">
            Nenhum pedido recente nesta sessão
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Por privacidade, o resumo do pedido fica disponível apenas logo após
            o envio.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex h-11 items-center rounded-xl bg-brand-primary px-5 text-sm font-bold text-white"
          >
            Voltar ao cardápio
          </Link>
        </main>
        <StoreFooter store={store} />
      </div>
    );
  }

  const whatsappMessage = buildOrderWhatsAppMessage(order, store, {
    pixPaymentStatus,
  });
  const whatsappUrl = buildWhatsAppUrl(store.whatsappNumber, whatsappMessage);

  const handleCopySummary = async () => {
    const ok = await copyTextWithFallback(whatsappMessage);
    if (ok) {
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2000);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <StoreHeader store={store} />

      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6">
        <div className="space-y-5 rounded-3xl border border-border-soft bg-surface-card p-5 shadow-sm sm:p-6">
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h1 className="mt-2 text-xl font-extrabold text-ink">
              Pedido enviado!
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Identificação do pedido:{' '}
              <strong className="font-extrabold text-brand-primary">
                {order.orderNumber}
              </strong>
            </p>
            <p className="mt-2 rounded-xl bg-brand-accent/60 p-3 text-xs text-ink">
              Envie o resumo no WhatsApp abaixo para agilizar a confirmação dos
              itens e do preparo pelo atendimento da {store.name}.
            </p>
          </div>

          {order.paymentMethod === 'infinitepay' && (
            <section
              aria-label="Status do pagamento InfinitePay"
              className={`space-y-2.5 rounded-2xl border p-4 text-xs ${
                order.paymentStatus === 'paid'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                  : 'border-brand-secondary/70 bg-brand-accent/45 text-ink'
              }`}
            >
              {checkingPayment ? (
                <div className="flex items-center gap-2 font-semibold">
                  <Loader2 className="h-4 w-4 animate-spin text-brand-primary" />
                  Confirmando pagamento com a InfinitePay...
                </div>
              ) : order.paymentStatus === 'paid' ? (
                <>
                  <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-800">
                    <CheckCircle2 className="h-5 w-5" />
                    Pagamento online confirmado!
                  </div>
                  <p>
                    Recebemos a confirmação da InfinitePay. Envie o resumo no
                    WhatsApp abaixo para acompanhar o preparo.
                  </p>
                  {order.paymentReceiptUrl && (
                    <a
                      href={order.paymentReceiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-emerald-800 underline"
                    >
                      Ver comprovante InfinitePay
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
                    <Clock className="h-5 w-5 text-brand-primary" />
                    Pagamento online pendente
                  </div>
                  <p className="text-ink-muted">
                    Caso ainda não tenha concluído o pagamento na InfinitePay,
                    você pode reabrir o link abaixo ou confirmar pelo WhatsApp.
                  </p>
                  {order.paymentUrl && (
                    <a
                      href={order.paymentUrl}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 text-xs font-bold text-white hover:bg-brand-primary-dark"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Pagar agora na InfinitePay ({formatCentsToBRL(order.total)})
                    </a>
                  )}
                </>
              )}
            </section>
          )}

          {order.paymentMethod === 'pix' && pixPaymentStatus === 'reported_paid' && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-950">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div>
                <p className="font-bold text-emerald-900">
                  Pagamento Pix informado — aguardando comprovante
                </p>
                <p className="mt-0.5 leading-relaxed">
                  Envie o resumo e anexe o comprovante do Pix na conversa do
                  WhatsApp abaixo para agilizar o preparo.
                </p>
              </div>
            </div>
          )}

          {order.paymentMethod === 'pix' && pixPaymentStatus === 'pay_later' && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <p className="font-bold text-amber-900">
                  Pagamento Pix pendente
                </p>
                <p className="mt-0.5 leading-relaxed">
                  Você pode pagar agora usando o QR Code abaixo ou combinar o
                  pagamento diretamente no WhatsApp.
                </p>
              </div>
            </div>
          )}

          {hasPixCard && (
            <PixPaymentSection
              pixKey={store.pixKey}
              amountCents={order.total}
              txid={order.orderNumber}
              title={
                pixPaymentStatus === 'reported_paid'
                  ? 'QR Code e código Pix do pedido'
                  : 'Pague com Pix agora'
              }
              subtitle={
                pixPaymentStatus === 'reported_paid'
                  ? 'Caso ainda precise concluir o Pix, escaneie o QR Code ou copie o código abaixo e envie o comprovante no WhatsApp.'
                  : 'Escaneie o QR Code ou copie o código Pix abaixo no app do seu banco e envie o comprovante no WhatsApp.'
              }
            />
          )}

          <div className="space-y-2.5">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <MessageCircle className="h-5 w-5" />
              Enviar pedido no WhatsApp
            </a>

            <Button variant="outline" fullWidth onClick={handleCopySummary}>
              {copiedSummary ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  Resumo copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copiar resumo do pedido
                </>
              )}
            </Button>
          </div>

          <div className="space-y-2 border-t border-border-soft pt-4 text-sm">
            <h2 className="font-bold text-ink">Resumo</h2>
            <p className="text-xs text-ink-muted">
              <strong>Cliente:</strong> {order.customerName} (
              {order.customerPhone})
            </p>
            <p className="text-xs text-ink-muted">
              <strong>Modalidade:</strong>{' '}
              {order.fulfillmentType === 'delivery'
                ? `Entrega — ${order.deliveryAddress}`
                : `Retirada — ${store.address}`}
            </p>
            <p className="text-xs text-ink-muted">
              <strong>Pagamento:</strong>{' '}
              {formatPaymentMethodLabel(order.paymentMethod)}
              {order.paymentStatus === 'paid' ? ' — Confirmado' : ''}
              {order.paymentMethod === 'pix' &&
              pixPaymentStatus === 'reported_paid'
                ? ' — Pagamento informado (aguardando comprovante)'
                : ''}
              {order.paymentMethod === 'pix' && pixPaymentStatus === 'pay_later'
                ? ' — Pendente'
                : ''}
              {order.paymentMethod === 'cash' && order.changeFor
                ? ` (troco para ${formatCentsToBRL(order.changeFor)})`
                : ''}
            </p>

            <ul className="space-y-1.5 border-y border-border-soft py-3 text-xs">
              {order.items.map((item, idx) => (
                <li key={idx} className="flex justify-between gap-2">
                  <div>
                    <span className="font-semibold text-ink">
                      {item.quantity}x {item.productName}
                      {item.variantName ? ` (${item.variantName})` : ''}
                    </span>
                    {item.notes && (
                      <p className="text-ink-muted italic">Obs.: {item.notes}</p>
                    )}
                  </div>
                  <span className="shrink-0 font-semibold text-ink">
                    {formatCentsToBRL(item.subtotal)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-ink-muted">
                <span>Subtotal</span>
                <span>{formatCentsToBRL(order.subtotal)}</span>
              </div>
              {order.fulfillmentType === 'delivery' && (
                <div className="flex justify-between text-ink-muted">
                  <span>Taxa de entrega</span>
                  <span>
                    {order.deliveryFee > 0
                      ? formatCentsToBRL(order.deliveryFee)
                      : 'Grátis / a combinar'}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-1 text-base font-extrabold text-ink">
                <span>Total</span>
                <span className="text-brand-primary">
                  {formatCentsToBRL(order.total)}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-2 text-center">
            <Link
              to="/"
              className="text-xs font-bold text-brand-primary hover:underline"
            >
              Voltar para o cardápio
            </Link>
          </div>
        </div>
      </main>

      <StoreFooter store={store} />
    </div>
  );
}
