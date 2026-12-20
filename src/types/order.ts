import type { PaymentMethod } from './store';

export type FulfillmentType = 'delivery' | 'pickup';

export type OrderStatus =
  | 'pending'
  | 'preparing'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled';

export type OrderPaymentStatus =
  | 'pending'
  | 'awaiting_receipt'
  | 'paid'
  | 'failed';

/**
 * Estado em memória do fluxo Pix em 2 etapas (usado no WhatsApp e na tela de
 * confirmação sem alterar o documento salvo no Firestore / firestore.rules).
 */
export type PixPaymentFlowStatus = 'reported_paid' | 'pay_later';

export interface OrderItem {
  productId: string;
  productName: string;
  variantId: string | null;
  variantName: string | null;
  unitPrice: number;
  quantity: number;
  notes: string;
  subtotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  deliveryAddress: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  changeFor: number | null;
  status: OrderStatus;
  createdAt: number;
  /** Campos gerenciados exclusivamente pelo backend (Admin SDK / Cloud Functions). */
  paymentStatus?: OrderPaymentStatus;
  paymentProvider?: 'infinitepay';
  paymentUrl?: string;
  paymentTransactionNsu?: string;
  paymentCaptureMethod?: string;
  paymentReceiptUrl?: string;
  paidAt?: number;
}

/** Payload de criação direta via cliente (Spark) — nunca inclui campos de pagamento pago. */
export type NewOrderInput = Omit<
  Order,
  | 'id'
  | 'createdAt'
  | 'paymentMethod'
  | 'paymentStatus'
  | 'paymentProvider'
  | 'paymentUrl'
  | 'paymentTransactionNsu'
  | 'paymentCaptureMethod'
  | 'paymentReceiptUrl'
  | 'paidAt'
> & {
  paymentMethod: Exclude<PaymentMethod, 'infinitepay'>;
};
