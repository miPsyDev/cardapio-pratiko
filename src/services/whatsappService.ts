import type { Order, OrderStatus, PixPaymentFlowStatus } from '../types/order';
import type { PaymentMethod, StoreConfig } from '../types/store';
import { formatCentsToBRL } from '../utils/currency';
import { formatPhoneBR, onlyDigits } from '../utils/normalize';

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: 'Pix',
  credit_card: 'Cartão de Crédito',
  debit_card: 'Cartão de Débito',
  cash: 'Dinheiro',
  infinitepay: 'Pagamento Online (InfinitePay)',
};

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pendente',
  preparing: 'Em preparo',
  out_for_delivery: 'Saiu para entrega',
  completed: 'Concluído',
  cancelled: 'Cancelado',
};

export function formatPaymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHOD_LABELS[method];
}

export function formatOrderStatusLabel(status: OrderStatus): string {
  return ORDER_STATUS_LABELS[status];
}

export function normalizeWhatsAppDigits(rawPhone: string): string {
  const digits = onlyDigits(rawPhone);
  if (!digits) return '';
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phoneDigits: string, message: string): string {
  const normalizedPhone = normalizeWhatsAppDigits(phoneDigits);
  const encodedMessage = encodeURIComponent(message);
  if (!normalizedPhone) {
    return `https://wa.me/?text=${encodedMessage}`;
  }
  return `https://wa.me/${normalizedPhone}?text=${encodedMessage}`;
}

function toSingleLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function formatCaptureMethod(method?: string): string {
  if (method === 'pix') return ' via Pix';
  if (method === 'credit_card') return ' via Cartão';
  return '';
}

export interface OrderWhatsAppMessageOptions {
  pixPaymentStatus?: PixPaymentFlowStatus;
}

export function buildOrderWhatsAppMessage(
  order: Order,
  _store?: Pick<StoreConfig, 'name' | 'address' | 'pixKey'>,
  options?: OrderWhatsAppMessageOptions,
): string {
  const lines: string[] = [
    '🍔 *NOVO PEDIDO — KITANDELLAS*',
    `📋 *Identificação:* ${order.orderNumber}`,
    '',
  ];

  if (order.fulfillmentType === 'delivery') {
    lines.push('🛵 *MODO: ENTREGA*');
    lines.push(`📍 *Endereço:* ${toSingleLine(order.deliveryAddress)}`);
  } else {
    lines.push('🏪 *MODO: RETIRADA NA LOJA*');
  }

  lines.push('');
  lines.push(`👤 *Cliente:* ${order.customerName}`);
  lines.push(`📞 *Telefone:* ${formatPhoneBR(order.customerPhone)}`);
  lines.push('');
  lines.push('🛒 *O QUE PREPARAR:*');

  for (const item of order.items) {
    const variantSuffix = item.variantName ? ` (${item.variantName})` : '';
    lines.push(
      `• *${item.quantity}x* ${item.productName}${variantSuffix} — ${formatCentsToBRL(item.subtotal)}`,
    );
    if (item.notes) {
      lines.push(`  ⚠️ _Obs.: ${toSingleLine(item.notes)}_`);
    }
  }

  lines.push('');
  lines.push(`Subtotal: ${formatCentsToBRL(order.subtotal)}`);
  if (order.fulfillmentType === 'delivery') {
    lines.push(
      `Taxa de entrega: ${
        order.deliveryFee > 0 ? formatCentsToBRL(order.deliveryFee) : 'Grátis'
      }`,
    );
  }
  lines.push(`💰 *TOTAL: ${formatCentsToBRL(order.total)}*`);
  lines.push(`💳 *Pagamento:* ${formatPaymentMethodLabel(order.paymentMethod)}`);

  if (order.paymentMethod === 'cash' && order.changeFor) {
    lines.push(`Troco para: ${formatCentsToBRL(order.changeFor)}`);
  }

  lines.push('');
  if (order.paymentStatus === 'paid') {
    lines.push(
      `✅ *Status do pagamento:* Confirmado online (InfinitePay${formatCaptureMethod(order.paymentCaptureMethod)}).`,
    );
  } else if (order.paymentMethod === 'infinitepay') {
    lines.push(
      '⏳ *Status do pagamento:* Pendente — aguardando confirmação da InfinitePay.',
    );
  } else if (order.paymentMethod === 'pix') {
    if (options?.pixPaymentStatus === 'reported_paid') {
      lines.push(
        '📎 *Status do pagamento:* Pix informado pelo cliente — aguardando comprovante aqui no WhatsApp.',
      );
    } else if (options?.pixPaymentStatus === 'pay_later') {
      lines.push(
        '⏳ *Status do pagamento:* Pix pendente — combinar pagamento aqui no WhatsApp.',
      );
    } else {
      lines.push(
        '⏳ *Status do pagamento:* Pix pendente — aguardando pagamento/comprovante aqui no WhatsApp.',
      );
    }
  } else {
    lines.push(
      '⏳ *Status do pagamento:* Pendente (pagamento na entrega/retirada).',
    );
  }

  return lines.join('\n');
}

export function buildCustomerWhatsAppUrl(
  customerPhone: string,
  order: Pick<Order, 'orderNumber' | 'customerName' | 'status'>,
): string {
  const message = `Olá, ${order.customerName}! Sobre o seu pedido *${order.orderNumber}* (status atual: ${formatOrderStatusLabel(order.status)}): `;
  return buildWhatsAppUrl(customerPhone, message);
}
