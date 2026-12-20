import { INFINITEPAY_CONFIG } from '../config/constants';
import type { FulfillmentType, Order, OrderPaymentStatus } from '../types/order';
import type { StoreConfig } from '../types/store';

export interface InfinitePayCheckoutRequest {
  customerName: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  deliveryAddress: string;
  items: Array<{
    productId: string;
    variantId: string | null;
    quantity: number;
    notes: string;
  }>;
  store: StoreConfig;
}

export interface InfinitePayCheckoutResponse {
  order: Order;
  paymentUrl: string;
}

export interface InfinitePayCheckResponse {
  paymentStatus: OrderPaymentStatus;
  captureMethod: string | null;
  receiptUrl: string | null;
}

interface StoredPendingOrder {
  order: Order;
  store: StoreConfig;
  savedAt: number;
}

/**
 * O checkout online da InfinitePay só fica disponível na vitrine quando:
 * 1) A loja configurou a InfiniteTag e habilitou 'infinitepay'; e
 * 2) A URL da Cloud Function (plano Blaze) está definida nas variáveis de ambiente.
 */
export function isInfinitePayOnlineReady(store: StoreConfig): boolean {
  return Boolean(
    INFINITEPAY_CONFIG.CREATE_LINK_FUNCTION_URL &&
      store.infinitePayHandle?.trim() &&
      store.paymentMethods.includes('infinitepay'),
  );
}

export function savePendingInfinitePayOrder(order: Order, store: StoreConfig): void {
  try {
    const payload: StoredPendingOrder = {
      order,
      store,
      savedAt: Date.now(),
    };
    sessionStorage.setItem(
      INFINITEPAY_CONFIG.PENDING_ORDER_STORAGE_KEY,
      JSON.stringify(payload),
    );
  } catch {
    // sessionStorage indisponível
  }
}

export function loadPendingInfinitePayOrder(
  expectedOrderId?: string | null,
): { order: Order; store: StoreConfig } | null {
  try {
    const raw = sessionStorage.getItem(
      INFINITEPAY_CONFIG.PENDING_ORDER_STORAGE_KEY,
    );
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<StoredPendingOrder>;
    if (!parsed.order || !parsed.store) return null;

    if (expectedOrderId && parsed.order.id !== expectedOrderId) {
      return null;
    }

    return { order: parsed.order, store: parsed.store };
  } catch {
    return null;
  }
}

export async function createInfinitePayOnlineOrder(
  params: InfinitePayCheckoutRequest,
): Promise<InfinitePayCheckoutResponse> {
  const endpoint = INFINITEPAY_CONFIG.CREATE_LINK_FUNCTION_URL;
  if (!endpoint) {
    throw new Error(
      'Pagamento online InfinitePay indisponível neste ambiente. Escolha outra forma de pagamento.',
    );
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: params.customerName,
      customerPhone: params.customerPhone,
      fulfillmentType: params.fulfillmentType,
      deliveryAddress: params.deliveryAddress,
      items: params.items,
      redirectBaseUrl: window.location.origin,
    }),
  });

  const data = (await response.json()) as Partial<InfinitePayCheckoutResponse> & {
    error?: string;
  };

  if (!response.ok || !data.order || !data.paymentUrl) {
    throw new Error(
      data.error ??
        'Não foi possível gerar o link de pagamento InfinitePay. Tente novamente.',
    );
  }

  savePendingInfinitePayOrder(data.order, params.store);

  return {
    order: data.order,
    paymentUrl: data.paymentUrl,
  };
}

export async function checkInfinitePayPaymentStatus(params: {
  orderNsu: string;
  slug?: string | null;
  transactionNsu?: string | null;
}): Promise<InfinitePayCheckResponse | null> {
  const endpoint = INFINITEPAY_CONFIG.CHECK_PAYMENT_FUNCTION_URL;
  if (!endpoint || !params.orderNsu) {
    return null;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orderNsu: params.orderNsu,
      slug: params.slug ?? '',
      transactionNsu: params.transactionNsu ?? '',
    }),
  });

  if (!response.ok) {
    return null;
  }

  return (await response.json()) as InfinitePayCheckResponse;
}
