import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
} from 'lucide-react';
import { PixPaymentSection } from '../../components/catalog/PixPaymentSection';
import { ProductImage } from '../../components/catalog/ProductImage';
import { StoreFooter } from '../../components/catalog/StoreFooter';
import { StoreHeader } from '../../components/catalog/StoreHeader';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { CHECKOUT_COOLDOWN_MS } from '../../config/constants';
import { checkoutFormSchema } from '../../schemas/checkoutSchema';
import { getPublicProducts } from '../../services/catalogService';
import {
  createInfinitePayOnlineOrder,
  isInfinitePayOnlineReady,
} from '../../services/infinitePayService';
import { createOrder, generateOrderNumber } from '../../services/orderService';
import { DEFAULT_STORE_CONFIG, getStoreConfig } from '../../services/storeService';
import {
  buildOrderWhatsAppMessage,
  buildWhatsAppUrl,
  formatPaymentMethodLabel,
} from '../../services/whatsappService';
import {
  selectCartSubtotal,
  useCartStore,
  type CartReconciliationReport,
} from '../../stores/useCartStore';
import type {
  FulfillmentType,
  OrderItem,
  PixPaymentFlowStatus,
} from '../../types/order';
import type { PaymentMethod, StoreConfig } from '../../types/store';
import { formatCentsToBRL, parseBRLToCents } from '../../utils/currency';

const COOLDOWN_STORAGE_KEY = 'cardapio-pratiko:lastOrderAt';

interface PendingPixDraft {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  deliveryAddress: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  store: StoreConfig;
}

export function CheckoutPage() {
  const navigate = useNavigate();

  const items = useCartStore((state) => state.items);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const clearCart = useCartStore((state) => state.clearCart);
  const reconcileWithCatalog = useCartStore(
    (state) => state.reconcileWithCatalog,
  );

  const [store, setStore] = useState<StoreConfig>(DEFAULT_STORE_CONFIG);
  const [isRevalidating, setIsRevalidating] = useState(true);
  const [revalidationReport, setRevalidationReport] =
    useState<CartReconciliationReport | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [fulfillmentType, setFulfillmentType] =
    useState<FulfillmentType>('delivery');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [changeForInput, setChangeForInput] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pixDraft, setPixDraft] = useState<PendingPixDraft | null>(null);
  const [confirmingPixMode, setConfirmingPixMode] =
    useState<PixPaymentFlowStatus | null>(null);
  const [pixConfirmError, setPixConfirmError] = useState<string | null>(null);

  // Revalidação obrigatória ao abrir o checkout (Seção 5.1)
  useEffect(() => {
    let active = true;

    async function revalidateOnOpen() {
      setIsRevalidating(true);
      try {
        const [freshStore, freshProducts] = await Promise.all([
          getStoreConfig(),
          getPublicProducts(),
        ]);

        if (!active) return;

        setStore(freshStore);

        if (!freshStore.deliveryEnabled && freshStore.pickupEnabled) {
          setFulfillmentType('pickup');
        } else if (freshStore.deliveryEnabled && !freshStore.pickupEnabled) {
          setFulfillmentType('delivery');
        }

        const visibleMethods = freshStore.paymentMethods.filter(
          (method) =>
            method !== 'infinitepay' || isInfinitePayOnlineReady(freshStore),
        );
        if (visibleMethods.length > 0) {
          setPaymentMethod((prev) =>
            visibleMethods.includes(prev) ? prev : visibleMethods[0],
          );
        }

        if (useCartStore.getState().items.length > 0) {
          const report = reconcileWithCatalog(freshProducts);
          if (report.hasChanges) {
            setRevalidationReport(report);
          }
        }
      } catch {
        if (active) {
          setSubmitError(
            'Não foi possível sincronizar os preços atuais do cardápio. Verifique sua conexão.',
          );
        }
      } finally {
        if (active) {
          setIsRevalidating(false);
        }
      }
    }

    revalidateOnOpen();
    return () => {
      active = false;
    };
  }, [reconcileWithCatalog]);

  const subtotal = selectCartSubtotal(items);
  const deliveryFee =
    fulfillmentType === 'delivery' ? Math.max(0, store.deliveryFee) : 0;
  const total = subtotal + deliveryFee;
  const belowMinOrder = store.minOrderValue > 0 && subtotal < store.minOrderValue;
  const availablePaymentMethods = store.paymentMethods.filter(
    (method) => method !== 'infinitepay' || isInfinitePayOnlineReady(store),
  );
  const isPixTwoStep =
    paymentMethod === 'pix' && store.pixKey.trim().length > 0;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    setFieldErrors({});
    setSubmitError(null);

    // Cooldown anti-spam básico (Seção 1.2)
    const lastOrderAt = Number(
      sessionStorage.getItem(COOLDOWN_STORAGE_KEY) ?? '0',
    );
    const elapsed = Date.now() - lastOrderAt;
    if (lastOrderAt > 0 && elapsed < CHECKOUT_COOLDOWN_MS) {
      const secondsLeft = Math.ceil((CHECKOUT_COOLDOWN_MS - elapsed) / 1000);
      setSubmitError(
        `Aguarde ${secondsLeft}s antes de enviar outro pedido.`,
      );
      return;
    }

    let changeForCents: number | null = null;
    if (paymentMethod === 'cash' && changeForInput.trim()) {
      const parsed = parseBRLToCents(changeForInput);
      if (parsed === null || parsed <= 0) {
        setFieldErrors({
          changeFor: 'Informe um valor válido para troco (ex.: 50,00).',
        });
        return;
      }
      changeForCents = parsed;
    }

    const formCheck = checkoutFormSchema.safeParse({
      customerName,
      customerPhone,
      fulfillmentType,
      deliveryAddress: fulfillmentType === 'delivery' ? deliveryAddress : '',
      paymentMethod,
      changeFor: paymentMethod === 'cash' ? changeForCents : null,
      website: honeypot,
    });

    if (!formCheck.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of formCheck.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);

    try {
      // Revalidação final obrigatória antes de gravar em orders (Seção 5.2)
      const [freshStore, freshProducts] = await Promise.all([
        getStoreConfig(),
        getPublicProducts(),
      ]);
      setStore(freshStore);

      if (!freshStore.isOpen) {
        setSubmitError(
          'A loja está fechada no momento e não está recebendo novos pedidos.',
        );
        return;
      }

      if (
        formCheck.data.fulfillmentType === 'delivery' &&
        !freshStore.deliveryEnabled
      ) {
        setSubmitError('A modalidade Entrega está desativada no momento.');
        return;
      }

      if (
        formCheck.data.fulfillmentType === 'pickup' &&
        !freshStore.pickupEnabled
      ) {
        setSubmitError('A modalidade Retirada está desativada no momento.');
        return;
      }

      const report = reconcileWithCatalog(freshProducts);
      if (report.hasChanges) {
        setRevalidationReport(report);
        setSubmitError(
          'Alguns itens ou preços foram atualizados no cardápio. Confira sua sacola e clique em finalizar novamente.',
        );
        return;
      }

      const freshItems = useCartStore.getState().items;
      if (freshItems.length === 0) {
        setSubmitError('Sua sacola está vazia.');
        return;
      }

      const orderItems: OrderItem[] = freshItems.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        variantId: item.variantId,
        variantName: item.variantName,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        notes: item.notes,
        subtotal: item.unitPrice * item.quantity,
      }));

      const freshSubtotal = orderItems.reduce(
        (sum, item) => sum + item.subtotal,
        0,
      );

      if (
        freshStore.minOrderValue > 0 &&
        freshSubtotal < freshStore.minOrderValue
      ) {
        setSubmitError(
          `O pedido mínimo é de ${formatCentsToBRL(freshStore.minOrderValue)}.`,
        );
        return;
      }

      const freshDeliveryFee =
        formCheck.data.fulfillmentType === 'delivery'
          ? Math.max(0, freshStore.deliveryFee)
          : 0;
      const freshTotal = freshSubtotal + freshDeliveryFee;

      if (
        formCheck.data.changeFor !== null &&
        formCheck.data.changeFor < freshTotal
      ) {
        setFieldErrors({
          changeFor: `O valor para troco deve ser maior ou igual ao total (${formatCentsToBRL(freshTotal)}).`,
        });
        return;
      }

      if (formCheck.data.paymentMethod === 'infinitepay') {
        if (!isInfinitePayOnlineReady(freshStore)) {
          setSubmitError(
            'Pagamento online InfinitePay indisponível no momento. Escolha Pix Copia e Cola, Cartão ou Dinheiro.',
          );
          return;
        }

        const { paymentUrl } = await createInfinitePayOnlineOrder({
          customerName: formCheck.data.customerName,
          customerPhone: formCheck.data.customerPhone,
          fulfillmentType: formCheck.data.fulfillmentType,
          deliveryAddress:
            formCheck.data.fulfillmentType === 'delivery'
              ? formCheck.data.deliveryAddress
              : '',
          items: freshItems.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
            notes: item.notes,
          })),
          store: freshStore,
        });

        sessionStorage.setItem(COOLDOWN_STORAGE_KEY, String(Date.now()));
        clearCart();
        window.location.href = paymentUrl;
        return;
      }

      if (
        formCheck.data.paymentMethod === 'pix' &&
        freshStore.pixKey.trim().length > 0
      ) {
        setPixConfirmError(null);
        setPixDraft({
          orderNumber: generateOrderNumber(formCheck.data.fulfillmentType),
          customerName: formCheck.data.customerName,
          customerPhone: formCheck.data.customerPhone,
          fulfillmentType: formCheck.data.fulfillmentType,
          deliveryAddress:
            formCheck.data.fulfillmentType === 'delivery'
              ? formCheck.data.deliveryAddress
              : '',
          items: orderItems,
          subtotal: freshSubtotal,
          deliveryFee: freshDeliveryFee,
          total: freshTotal,
          store: freshStore,
        });
        return;
      }

      const createdOrder = await createOrder({
        customerName: formCheck.data.customerName,
        customerPhone: formCheck.data.customerPhone,
        fulfillmentType: formCheck.data.fulfillmentType,
        deliveryAddress:
          formCheck.data.fulfillmentType === 'delivery'
            ? formCheck.data.deliveryAddress
            : '',
        items: orderItems,
        subtotal: freshSubtotal,
        deliveryFee: freshDeliveryFee,
        total: freshTotal,
        paymentMethod: formCheck.data.paymentMethod,
        changeFor: formCheck.data.changeFor,
      });

      sessionStorage.setItem(COOLDOWN_STORAGE_KEY, String(Date.now()));
      clearCart();

      navigate('/pedido-confirmado', {
        replace: true,
        state: {
          order: createdOrder,
          store: freshStore,
        },
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Não foi possível registrar seu pedido. Tente novamente.';
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClosePixModal = () => {
    if (confirmingPixMode) return;
    setPixDraft(null);
    setPixConfirmError(null);
  };

  const handleFinalizePixOrder = async (
    pixPaymentStatus: PixPaymentFlowStatus,
  ) => {
    if (!pixDraft || confirmingPixMode) return;

    setPixConfirmError(null);
    setConfirmingPixMode(pixPaymentStatus);

    // Abre uma janela durante o gesto de clique para evitar bloqueio de pop-up
    // após a gravação assíncrona no Firestore (especialmente no iOS Safari).
    let whatsappWindow: Window | null = null;
    try {
      whatsappWindow = window.open('about:blank', '_blank');
    } catch {
      whatsappWindow = null;
    }

    try {
      const createdOrder = await createOrder({
        orderNumber: pixDraft.orderNumber,
        customerName: pixDraft.customerName,
        customerPhone: pixDraft.customerPhone,
        fulfillmentType: pixDraft.fulfillmentType,
        deliveryAddress: pixDraft.deliveryAddress,
        items: pixDraft.items,
        subtotal: pixDraft.subtotal,
        deliveryFee: pixDraft.deliveryFee,
        total: pixDraft.total,
        paymentMethod: 'pix',
        changeFor: null,
      });

      sessionStorage.setItem(COOLDOWN_STORAGE_KEY, String(Date.now()));
      clearCart();

      const whatsappMessage = buildOrderWhatsAppMessage(
        createdOrder,
        pixDraft.store,
        { pixPaymentStatus },
      );
      const whatsappUrl = buildWhatsAppUrl(
        pixDraft.store.whatsappNumber,
        whatsappMessage,
      );

      if (whatsappWindow && !whatsappWindow.closed) {
        try {
          whatsappWindow.opener = null;
        } catch {
          // Ignora restrições de ambiente em WebViews
        }
        whatsappWindow.location.href = whatsappUrl;
      } else {
        window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
      }

      const confirmedStore = pixDraft.store;
      setPixDraft(null);

      navigate('/pedido-confirmado', {
        replace: true,
        state: {
          order: createdOrder,
          store: confirmedStore,
          pixPaymentStatus,
        },
      });
    } catch (err) {
      if (whatsappWindow && !whatsappWindow.closed) {
        whatsappWindow.close();
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Não foi possível registrar seu pedido. Tente novamente.';
      setPixConfirmError(message);
    } finally {
      setConfirmingPixMode(null);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <StoreHeader store={store} />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Continuar comprando
        </Link>

        <h1 className="mt-3 text-xl font-extrabold text-ink">Sua sacola</h1>

        {revalidationReport && revalidationReport.hasChanges && (
          <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
              Atualizamos sua sacola com o cardápio mais recente:
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {revalidationReport.removedItems.map((removed, idx) => (
                <li key={`rm-${idx}`}>
                  <strong>
                    {removed.productName}
                    {removed.variantName ? ` (${removed.variantName})` : ''}
                  </strong>{' '}
                  removido: {removed.reason}
                </li>
              ))}
              {revalidationReport.priceUpdatedItems.map((updated, idx) => (
                <li key={`up-${idx}`}>
                  <strong>
                    {updated.productName}
                    {updated.variantName ? ` (${updated.variantName})` : ''}
                  </strong>
                  : preço atualizado de {formatCentsToBRL(updated.oldPrice)} para{' '}
                  {formatCentsToBRL(updated.newPrice)}.
                </li>
              ))}
            </ul>
          </div>
        )}

        {items.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-border-soft bg-surface-card p-8 text-center">
            <ShoppingBag className="mx-auto h-10 w-10 text-brand-secondary" />
            <h2 className="mt-3 text-base font-bold text-ink">
              Sua sacola está vazia
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Adicione itens do cardápio para montar seu pedido.
            </p>
            <Button className="mt-4" onClick={() => navigate('/')}>
              Explorar cardápio
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-6" noValidate>
            {/* Campo honeypot invisível (Seção 1.2) */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="website-field">Website</label>
              <input
                id="website-field"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            {/* Itens da sacola */}
            <section className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4">
              <h2 className="text-sm font-bold text-ink">
                Itens ({items.length})
              </h2>

              <div className="divide-y divide-border-soft">
                {items.map((item) => (
                  <div key={item.key} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                    <ProductImage
                      src={item.imageUrl}
                      slug={item.productSlug}
                      alt={item.productName}
                      className="h-16 w-16 shrink-0 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-ink">
                            {item.productName}
                          </p>
                          {item.variantName && (
                            <p className="text-xs font-medium text-brand-primary">
                              {item.variantName}
                            </p>
                          )}
                          {item.notes && (
                            <p className="mt-0.5 text-xs text-ink-muted italic">
                              Obs.: {item.notes}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.key)}
                          aria-label={`Remover ${item.productName}`}
                          className="cursor-pointer p-1 text-ink-muted hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center rounded-lg border border-border-soft bg-surface">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.key, item.quantity - 1)
                            }
                            aria-label="Diminuir"
                            className="flex h-8 w-8 cursor-pointer items-center justify-center"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-bold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.key, item.quantity + 1)
                            }
                            aria-label="Aumentar"
                            className="flex h-8 w-8 cursor-pointer items-center justify-center"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <span className="text-sm font-bold text-ink">
                          {formatCentsToBRL(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {belowMinOrder && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                  Pedido mínimo de {formatCentsToBRL(store.minOrderValue)}. Faltam{' '}
                  {formatCentsToBRL(store.minOrderValue - subtotal)} para
                  finalizar.
                </div>
              )}
            </section>

            {/* Dados do cliente */}
            <section className="space-y-4 rounded-2xl border border-border-soft bg-surface-card p-4">
              <h2 className="text-sm font-bold text-ink">Seus dados</h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="customer-name"
                    className="mb-1 block text-xs font-semibold text-ink"
                  >
                    Seu nome *
                  </label>
                  <input
                    id="customer-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ex.: Maria Silva"
                    className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm text-ink focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 focus:outline-none"
                  />
                  {fieldErrors.customerName && (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.customerName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="customer-phone"
                    className="mb-1 block text-xs font-semibold text-ink"
                  >
                    WhatsApp / Telefone (com DDD) *
                  </label>
                  <input
                    id="customer-phone"
                    type="tel"
                    inputMode="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="(64) 99999-9999"
                    className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm text-ink focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 focus:outline-none"
                  />
                  {fieldErrors.customerPhone && (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.customerPhone}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Entrega ou Retirada */}
            <section className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4">
              <h2 className="text-sm font-bold text-ink">
                Como prefere receber?
              </h2>

              <div className="grid grid-cols-2 gap-2.5">
                {store.deliveryEnabled && (
                  <button
                    type="button"
                    onClick={() => setFulfillmentType('delivery')}
                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border p-3 text-sm font-bold transition ${
                      fulfillmentType === 'delivery'
                        ? 'border-brand-primary bg-brand-accent/50 text-brand-primary-dark ring-1 ring-brand-primary'
                        : 'border-border-soft bg-surface text-ink-muted hover:border-brand-secondary'
                    }`}
                  >
                    <Truck className="h-4 w-4" />
                    Entrega
                  </button>
                )}

                {store.pickupEnabled && (
                  <button
                    type="button"
                    onClick={() => setFulfillmentType('pickup')}
                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border p-3 text-sm font-bold transition ${
                      fulfillmentType === 'pickup'
                        ? 'border-brand-primary bg-brand-accent/50 text-brand-primary-dark ring-1 ring-brand-primary'
                        : 'border-border-soft bg-surface text-ink-muted hover:border-brand-secondary'
                    }`}
                  >
                    <Store className="h-4 w-4" />
                    Retirada
                  </button>
                )}
              </div>

              {fulfillmentType === 'delivery' ? (
                <div>
                  <label
                    htmlFor="delivery-address"
                    className="mb-1 block text-xs font-semibold text-ink"
                  >
                    Endereço completo para entrega *
                  </label>
                  <textarea
                    id="delivery-address"
                    rows={2}
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Rua, número, setor/bairro e ponto de referência"
                    className="w-full rounded-xl border border-border-soft bg-surface px-3 py-2 text-sm text-ink focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 focus:outline-none"
                  />
                  {fieldErrors.deliveryAddress && (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.deliveryAddress}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-xl bg-brand-accent/40 p-3 text-xs text-ink">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
                  <div>
                    <p className="font-bold">Retirada no balcão</p>
                    <p className="text-ink-muted">{store.address}</p>
                  </div>
                </div>
              )}
            </section>

            {/* Pagamento */}
            <section className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4">
              <h2 className="text-sm font-bold text-ink">Forma de pagamento</h2>

              <div className="grid grid-cols-2 gap-2">
                {availablePaymentMethods.map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(method);
                      if (method !== 'cash') {
                        setChangeForInput('');
                      }
                    }}
                    className={`cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-bold transition sm:text-sm ${
                      paymentMethod === method
                        ? 'border-brand-primary bg-brand-accent/50 text-brand-primary-dark ring-1 ring-brand-primary'
                        : 'border-border-soft bg-surface text-ink-muted hover:border-brand-secondary'
                    }`}
                  >
                    {formatPaymentMethodLabel(method)}
                  </button>
                ))}
              </div>

              {paymentMethod === 'infinitepay' && (
                <p className="rounded-xl border border-brand-secondary/50 bg-brand-accent/45 p-3 text-xs text-ink">
                  Você será redirecionado ao ambiente seguro da{' '}
                  <strong>InfinitePay</strong> para pagar online via Pix ou
                  Cartão. Após concluir, retornará automaticamente ao resumo do
                  pedido.
                </p>
              )}

              {paymentMethod === 'cash' && (
                <div>
                  <label
                    htmlFor="change-for"
                    className="mb-1 block text-xs font-semibold text-ink"
                  >
                    Precisa de troco para quanto? (opcional)
                  </label>
                  <input
                    id="change-for"
                    type="text"
                    inputMode="decimal"
                    value={changeForInput}
                    onChange={(e) => setChangeForInput(e.target.value)}
                    placeholder="Ex.: 50,00"
                    className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm text-ink focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 focus:outline-none"
                  />
                  {fieldErrors.changeFor && (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.changeFor}
                    </p>
                  )}
                </div>
              )}

              {paymentMethod === 'pix' && store.pixKey.trim().length > 0 && (
                <p className="rounded-xl bg-brand-accent/40 p-3 text-xs text-ink-muted">
                  Na próxima etapa você verá o QR Code e o código Pix Copia e
                  Cola com o valor exato para pagar antes de enviar o pedido no
                  WhatsApp.
                </p>
              )}
            </section>

            {/* Resumo e envio */}
            <section className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-ink-muted">
                  <span>Subtotal</span>
                  <span>{formatCentsToBRL(subtotal)}</span>
                </div>
                {fulfillmentType === 'delivery' && (
                  <div className="flex justify-between text-ink-muted">
                    <span>Taxa de entrega</span>
                    <span>
                      {deliveryFee > 0
                        ? formatCentsToBRL(deliveryFee)
                        : 'Grátis / a combinar'}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-border-soft pt-2 text-base font-extrabold text-ink">
                  <span>Total</span>
                  <span className="text-brand-primary">
                    {formatCentsToBRL(total)}
                  </span>
                </div>
              </div>

              {!isRevalidating && !store.isOpen && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                  A loja está fechada no momento. Aguarde a abertura para enviar
                  seu pedido.
                </p>
              )}

              {submitError && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800"
                >
                  {submitError}
                </p>
              )}

              <Button
                type="submit"
                fullWidth
                size="lg"
                loading={isSubmitting || isRevalidating}
                disabled={!store.isOpen || belowMinOrder}
              >
                {isPixTwoStep
                  ? `Continuar para pagamento Pix • ${formatCentsToBRL(total)}`
                  : `Finalizar pedido • ${formatCentsToBRL(total)}`}
              </Button>

              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-muted">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
                <span>
                  Ao finalizar, seu pedido é registrado e o resumo será aberto
                  no WhatsApp (serviço de terceiros) para confirmação com nossa
                  equipe. Veja nossa{' '}
                  <Link
                    to="/privacidade"
                    className="font-semibold text-brand-primary underline"
                  >
                    Política de Privacidade
                  </Link>
                  .
                </span>
              </p>
            </section>
          </form>
        )}
      </main>

      <Modal
        open={Boolean(pixDraft)}
        onClose={handleClosePixModal}
        title="Pagamento via Pix"
        maxWidthClass="sm:max-w-lg"
      >
        {pixDraft && (
          <div className="space-y-4 p-4 sm:p-5">
            <div className="rounded-2xl border border-border-soft bg-surface p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-ink-muted">
                  Pedido{' '}
                  <strong className="text-ink">{pixDraft.orderNumber}</strong>
                </span>
                <span className="rounded-full bg-brand-accent px-2.5 py-0.5 text-[11px] font-bold text-brand-primary-dark">
                  {pixDraft.fulfillmentType === 'delivery'
                    ? 'Entrega'
                    : 'Retirada'}
                </span>
              </div>

              <div className="mt-2 space-y-1 border-t border-border-soft pt-2">
                <div className="flex justify-between text-ink-muted">
                  <span>
                    Subtotal ({pixDraft.items.length}{' '}
                    {pixDraft.items.length === 1 ? 'item' : 'itens'})
                  </span>
                  <span>{formatCentsToBRL(pixDraft.subtotal)}</span>
                </div>
                {pixDraft.fulfillmentType === 'delivery' && (
                  <div className="flex justify-between text-ink-muted">
                    <span>Taxa de entrega</span>
                    <span>
                      {pixDraft.deliveryFee > 0
                        ? formatCentsToBRL(pixDraft.deliveryFee)
                        : 'Grátis / a combinar'}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-1 text-base font-extrabold text-ink">
                  <span>Total a pagar</span>
                  <span className="text-brand-primary">
                    {formatCentsToBRL(pixDraft.total)}
                  </span>
                </div>
              </div>
            </div>

            <PixPaymentSection
              pixKey={pixDraft.store.pixKey}
              amountCents={pixDraft.total}
              txid={pixDraft.orderNumber}
              title="Pague com QR Code ou Pix Copia e Cola"
              subtitle="Faça o Pix no app do seu banco e depois toque no botão verde abaixo para enviar o pedido e o comprovante no WhatsApp."
            />

            {pixConfirmError && (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800"
              >
                {pixConfirmError}
              </p>
            )}

            <div className="space-y-2.5 pt-1">
              <Button
                variant="whatsapp"
                fullWidth
                size="lg"
                loading={confirmingPixMode === 'reported_paid'}
                disabled={Boolean(confirmingPixMode)}
                onClick={() => handleFinalizePixOrder('reported_paid')}
              >
                <MessageCircle className="h-5 w-5" />
                Já paguei — Enviar pedido no WhatsApp
              </Button>

              <div className="flex flex-col items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={Boolean(confirmingPixMode)}
                  onClick={() => handleFinalizePixOrder('pay_later')}
                  className="cursor-pointer py-1 text-xs font-medium text-ink-muted underline decoration-ink-muted/50 underline-offset-4 transition hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {confirmingPixMode === 'pay_later'
                    ? 'Enviando pedido...'
                    : 'Enviar pedido sem pagar agora'}
                </button>

                <Button
                  variant="ghost"
                  size="sm"
                  fullWidth
                  disabled={Boolean(confirmingPixMode)}
                  onClick={handleClosePixModal}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Voltar e editar pedido
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <StoreFooter store={store} />
    </div>
  );
}
