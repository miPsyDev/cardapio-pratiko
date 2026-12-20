import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  ADMIN_ORDERS_LIMIT,
  COLLECTIONS,
} from '../config/constants';
import { getDb } from '../config/firebase';
import { newOrderPayloadSchema } from '../schemas/checkoutSchema';
import type {
  FulfillmentType,
  NewOrderInput,
  Order,
  OrderStatus,
} from '../types/order';

export function generateOrderNumber(fulfillmentType: FulfillmentType): string {
  const prefix = fulfillmentType === 'delivery' ? 'ENTREGA' : 'RETIRADA';
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${randomDigits}`;
}

export type CreateOrderParams = Omit<NewOrderInput, 'orderNumber' | 'status'> & {
  orderNumber?: string;
};

/**
 * Cria o pedido no Firestore com validação estrita e retorna o objeto completo
 * em memória para a tela /pedido-confirmado (visitantes não leem a coleção orders).
 */
export async function createOrder(params: CreateOrderParams): Promise<Order> {
  const { orderNumber, ...rest } = params;
  const candidate: NewOrderInput = {
    ...rest,
    orderNumber: orderNumber?.trim() || generateOrderNumber(params.fulfillmentType),
    status: 'pending',
  };

  const validated = newOrderPayloadSchema.parse(candidate);

  const docRef = await addDoc(collection(getDb(), COLLECTIONS.ORDERS), {
    ...validated,
    createdAt: serverTimestamp(),
  });

  return {
    id: docRef.id,
    ...validated,
    createdAt: Date.now(),
  };
}

function parseTimestamp(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return Date.now();
}

/**
 * Único listener onSnapshot da aplicação — uso exclusivo no painel /admin,
 * limitado aos últimos pedidos para respeitar as cotas do plano Spark.
 */
export function subscribeAdminOrders(
  onData: (orders: Order[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const q = query(
    collection(getDb(), COLLECTIONS.ORDERS),
    orderBy('createdAt', 'desc'),
    limit(ADMIN_ORDERS_LIMIT),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const orders: Order[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        return {
          id: docSnap.id,
          orderNumber: String(data.orderNumber ?? ''),
          customerName: String(data.customerName ?? ''),
          customerPhone: String(data.customerPhone ?? ''),
          fulfillmentType:
            data.fulfillmentType === 'pickup' ? 'pickup' : 'delivery',
          deliveryAddress: String(data.deliveryAddress ?? ''),
          items: Array.isArray(data.items)
            ? (data.items as Order['items'])
            : [],
          subtotal: typeof data.subtotal === 'number' ? data.subtotal : 0,
          deliveryFee:
            typeof data.deliveryFee === 'number' ? data.deliveryFee : 0,
          total: typeof data.total === 'number' ? data.total : 0,
          paymentMethod:
            (data.paymentMethod as Order['paymentMethod']) ?? 'pix',
          changeFor:
            typeof data.changeFor === 'number' ? data.changeFor : null,
          status: (data.status as OrderStatus) ?? 'pending',
          createdAt: parseTimestamp(data.createdAt),
          paymentStatus:
            typeof data.paymentStatus === 'string'
              ? (data.paymentStatus as Order['paymentStatus'])
              : undefined,
          paymentProvider:
            data.paymentProvider === 'infinitepay' ? 'infinitepay' : undefined,
          paymentUrl:
            typeof data.paymentUrl === 'string' ? data.paymentUrl : undefined,
          paymentTransactionNsu:
            typeof data.paymentTransactionNsu === 'string'
              ? data.paymentTransactionNsu
              : undefined,
          paymentCaptureMethod:
            typeof data.paymentCaptureMethod === 'string'
              ? data.paymentCaptureMethod
              : undefined,
          paymentReceiptUrl:
            typeof data.paymentReceiptUrl === 'string'
              ? data.paymentReceiptUrl
              : undefined,
          paidAt: typeof data.paidAt === 'number' ? data.paidAt : undefined,
        };
      });

      onData(orders);
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
): Promise<void> {
  await updateDoc(doc(getDb(), COLLECTIONS.ORDERS, orderId), { status });
}
