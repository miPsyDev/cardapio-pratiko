import { getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onRequest } from 'firebase-functions/v2/https';

if (getApps().length === 0) {
  initializeApp();
}

const db = getFirestore();

const REGION = 'southamerica-east1';
const INFINITEPAY_LINKS_ENDPOINT =
  'https://api.infinitepay.io/invoices/public/checkout/links';
const INFINITEPAY_PAYMENT_CHECK_ENDPOINT =
  'https://api.infinitepay.io/invoices/public/checkout/payment_check';

const DEFAULT_APP_ORIGIN = 'https://cardapio-pratiko.web.app';
const HANDLE_REGEX = /^[a-zA-Z0-9._-]{2,60}$/;

type FulfillmentType = 'delivery' | 'pickup';

interface StoreConfigDoc {
  name?: string;
  isOpen?: boolean;
  deliveryEnabled?: boolean;
  pickupEnabled?: boolean;
  deliveryFee?: number;
  minOrderValue?: number;
  paymentMethods?: string[];
  infinitePayHandle?: string;
}

interface ProductVariantDoc {
  id: string;
  name: string;
  price: number;
  promotionalPrice?: number | null;
  available: boolean;
}

interface ProductDoc {
  name: string;
  price: number;
  promotionalPrice?: number | null;
  hasVariants: boolean;
  variants?: ProductVariantDoc[];
  available: boolean;
  active: boolean;
}

interface RequestedItemInput {
  productId: string;
  variantId?: string | null;
  quantity: number;
  notes?: string;
}

interface CreateLinkRequestBody {
  customerName: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  deliveryAddress?: string;
  items: RequestedItemInput[];
  redirectBaseUrl?: string;
}

interface InfinitePayLinkApiResponse {
  url?: string;
  checkout_url?: string;
  slug?: string;
  invoice_slug?: string;
  message?: string;
}

interface InfinitePayPaymentCheckResponse {
  success?: boolean;
  paid?: boolean;
  amount?: number;
  paid_amount?: number;
  installments?: number;
  capture_method?: string;
  receipt_url?: string;
}

function getEffectivePrice(price: number, promotionalPrice?: number | null): number {
  if (
    typeof promotionalPrice === 'number' &&
    Number.isInteger(promotionalPrice) &&
    promotionalPrice > 0 &&
    promotionalPrice < price
  ) {
    return promotionalPrice;
  }
  return price;
}

function generateOrderNumber(fulfillmentType: FulfillmentType): string {
  const prefix = fulfillmentType === 'delivery' ? 'ENTREGA' : 'RETIRADA';
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${randomDigits}`;
}

function sanitizeHandle(raw?: string): string {
  return (raw ?? '').trim().replace(/^\$+/, '').trim();
}

function sanitizeDigits(raw?: string): string {
  return (raw ?? '').replace(/\D/g, '');
}

function resolveSafeRedirectBaseUrl(requested?: string): string {
  const allowedList = (process.env.ALLOWED_APP_ORIGINS ?? DEFAULT_APP_ORIGIN)
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (requested) {
    try {
      const parsed = new URL(requested);
      const normalized = `${parsed.protocol}//${parsed.host}`;
      if (allowedList.includes(normalized)) {
        return normalized;
      }
    } catch {
      // Fallback para origem padrão segura
    }
  }

  return allowedList[0] ?? DEFAULT_APP_ORIGIN;
}

function resolveWebhookUrl(): string | undefined {
  const explicit = process.env.INFINITEPAY_WEBHOOK_URL?.trim();
  if (explicit) return explicit;

  const projectId = process.env.GCLOUD_PROJECT ?? process.env.GCP_PROJECT;
  if (!projectId) return undefined;

  return `https://${REGION}-${projectId}.cloudfunctions.net/infinitePayWebhook`;
}

function buildInfinitePayHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const apiKey = process.env.INFINITEPAY_API_KEY?.trim();
  if (apiKey) {
    headers['X-Api-Key'] = apiKey;
  }
  return headers;
}

async function verifyPaymentWithInfinitePay(params: {
  handle: string;
  orderNsu: string;
  transactionNsu: string;
  slug: string;
}): Promise<InfinitePayPaymentCheckResponse> {
  const response = await fetch(INFINITEPAY_PAYMENT_CHECK_ENDPOINT, {
    method: 'POST',
    headers: buildInfinitePayHeaders(),
    body: JSON.stringify({
      handle: params.handle,
      order_nsu: params.orderNsu,
      transaction_nsu: params.transactionNsu,
      slug: params.slug,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `InfinitePay payment_check retornou HTTP ${response.status}: ${errorText}`,
    );
  }

  return (await response.json()) as InfinitePayPaymentCheckResponse;
}

/**
 * Requer plano Firebase Blaze (Cloud Functions v2).
 * Valida produtos e preços diretamente no Firestore, recalcula todos os totais
 * em centavos no servidor, cria o pedido via Admin SDK com paymentStatus='pending'
 * e gera o link de pagamento no Checkout Integrado da InfinitePay.
 */
export const createInfinitePayLink = onRequest(
  { region: REGION, cors: true, maxInstances: 10 },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Método não permitido.' });
      return;
    }

    try {
      const body = req.body as Partial<CreateLinkRequestBody>;

      const customerName = String(body.customerName ?? '').trim();
      const customerPhone = sanitizeDigits(body.customerPhone);
      const fulfillmentType: FulfillmentType | null =
        body.fulfillmentType === 'delivery' || body.fulfillmentType === 'pickup'
          ? body.fulfillmentType
          : null;
      const deliveryAddress =
        fulfillmentType === 'delivery'
          ? String(body.deliveryAddress ?? '').trim()
          : '';
      const rawItems = Array.isArray(body.items) ? body.items : [];

      if (customerName.length < 2 || customerName.length > 80) {
        res.status(400).json({ error: 'Nome do cliente inválido.' });
        return;
      }

      if (customerPhone.length < 10 || customerPhone.length > 15) {
        res.status(400).json({ error: 'Telefone do cliente inválido.' });
        return;
      }

      if (!fulfillmentType) {
        res.status(400).json({ error: 'Modalidade de entrega inválida.' });
        return;
      }

      if (
        fulfillmentType === 'delivery' &&
        (deliveryAddress.length < 5 || deliveryAddress.length > 250)
      ) {
        res.status(400).json({ error: 'Endereço de entrega inválido.' });
        return;
      }

      if (rawItems.length < 1 || rawItems.length > 30) {
        res.status(400).json({ error: 'Quantidade de itens inválida.' });
        return;
      }

      // 1. Validar configuração da loja no Firestore
      const storeSnap = await db.collection('storeConfig').doc('main').get();
      if (!storeSnap.exists) {
        res.status(503).json({ error: 'Configuração da loja indisponível.' });
        return;
      }

      const store = storeSnap.data() as StoreConfigDoc;
      if (!store.isOpen) {
        res.status(400).json({ error: 'A loja está fechada no momento.' });
        return;
      }

      if (fulfillmentType === 'delivery' && !store.deliveryEnabled) {
        res.status(400).json({ error: 'Entrega desativada no momento.' });
        return;
      }

      if (fulfillmentType === 'pickup' && !store.pickupEnabled) {
        res.status(400).json({ error: 'Retirada desativada no momento.' });
        return;
      }

      const handle = sanitizeHandle(store.infinitePayHandle);
      const allowsInfinitePay =
        Array.isArray(store.paymentMethods) &&
        store.paymentMethods.includes('infinitepay');

      if (!handle || !HANDLE_REGEX.test(handle) || !allowsInfinitePay) {
        res.status(400).json({
          error: 'Pagamento online via InfinitePay não está habilitado nesta loja.',
        });
        return;
      }

      // 2. Carregar produtos reais do Firestore (nunca confiar em preços do cliente)
      const uniqueProductIds = Array.from(
        new Set(rawItems.map((item) => String(item.productId ?? '').trim())),
      ).filter(Boolean);

      if (uniqueProductIds.length === 0) {
        res.status(400).json({ error: 'Nenhum produto válido informado.' });
        return;
      }

      const productRefs = uniqueProductIds.map((id) =>
        db.collection('products').doc(id),
      );
      const productSnaps = await db.getAll(...productRefs);
      const productMap = new Map<string, ProductDoc>();

      for (const snap of productSnaps) {
        if (snap.exists) {
          productMap.set(snap.id, snap.data() as ProductDoc);
        }
      }

      const validatedItems: Array<{
        productId: string;
        productName: string;
        variantId: string | null;
        variantName: string | null;
        unitPrice: number;
        quantity: number;
        notes: string;
        subtotal: number;
      }> = [];

      for (const reqItem of rawItems) {
        const productId = String(reqItem.productId ?? '').trim();
        const product = productMap.get(productId);

        if (!product || !product.active || !product.available) {
          res.status(409).json({
            error: `Um dos itens da sacola está indisponível (${product?.name ?? productId}).`,
          });
          return;
        }

        const quantity = Math.trunc(Number(reqItem.quantity));
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
          res.status(400).json({ error: 'Quantidade de item inválida.' });
          return;
        }

        const notes = String(reqItem.notes ?? '').trim().slice(0, 200);
        let variantId: string | null = null;
        let variantName: string | null = null;
        let unitPrice = 0;

        if (product.hasVariants) {
          const requestedVariantId = reqItem.variantId
            ? String(reqItem.variantId).trim()
            : '';
          const variant = (product.variants ?? []).find(
            (v) => v.id === requestedVariantId,
          );
          if (!variant || !variant.available) {
            res.status(409).json({
              error: `A opção selecionada de "${product.name}" está indisponível.`,
            });
            return;
          }
          variantId = variant.id;
          variantName = variant.name;
          unitPrice = getEffectivePrice(variant.price, variant.promotionalPrice);
        } else {
          unitPrice = getEffectivePrice(product.price, product.promotionalPrice);
        }

        if (!Number.isInteger(unitPrice) || unitPrice <= 0) {
          res.status(500).json({ error: 'Preço de produto inválido no catálogo.' });
          return;
        }

        validatedItems.push({
          productId,
          productName: product.name,
          variantId,
          variantName,
          unitPrice,
          quantity,
          notes,
          subtotal: unitPrice * quantity,
        });
      }

      const subtotal = validatedItems.reduce((sum, item) => sum + item.subtotal, 0);
      const minOrderValue =
        typeof store.minOrderValue === 'number' && store.minOrderValue > 0
          ? Math.trunc(store.minOrderValue)
          : 0;

      if (minOrderValue > 0 && subtotal < minOrderValue) {
        res.status(400).json({
          error: 'O valor da sacola é inferior ao pedido mínimo configurado.',
        });
        return;
      }

      const deliveryFee =
        fulfillmentType === 'delivery' &&
        typeof store.deliveryFee === 'number' &&
        store.deliveryFee > 0
          ? Math.trunc(store.deliveryFee)
          : 0;
      const total = subtotal + deliveryFee;

      // 3. Criar documento do pedido via Admin SDK (status de pagamento gerenciado pelo servidor)
      const orderRef = db.collection('orders').doc();
      const orderId = orderRef.id;
      const orderNumber = generateOrderNumber(fulfillmentType);

      const baseOrderRecord = {
        orderNumber,
        customerName,
        customerPhone,
        fulfillmentType,
        deliveryAddress,
        items: validatedItems,
        subtotal,
        deliveryFee,
        total,
        paymentMethod: 'infinitepay' as const,
        changeFor: null,
        status: 'pending' as const,
        paymentStatus: 'pending' as const,
        paymentProvider: 'infinitepay' as const,
        infinitePayOrderNsu: orderId,
        createdAt: FieldValue.serverTimestamp(),
      };

      await orderRef.set(baseOrderRecord);

      // 4. Criar link de pagamento na API oficial do Checkout Integrado da InfinitePay
      const infinitePayItems = validatedItems.map((item) => ({
        description: item.variantName
          ? `${item.productName} (${item.variantName})`
          : item.productName,
        price: item.unitPrice,
        quantity: item.quantity,
      }));

      if (deliveryFee > 0) {
        infinitePayItems.push({
          description: 'Taxa de entrega',
          price: deliveryFee,
          quantity: 1,
        });
      }

      const redirectBase = resolveSafeRedirectBaseUrl(body.redirectBaseUrl);
      const redirectUrl = `${redirectBase}/pedido-confirmado?order_nsu=${encodeURIComponent(orderId)}`;
      const webhookUrl = resolveWebhookUrl();

      const checkoutPayload: Record<string, unknown> = {
        handle,
        items: infinitePayItems,
        order_nsu: orderId,
        redirect_url: redirectUrl,
        customer: {
          name: customerName,
          phone_number:
            customerPhone.length <= 11 ? `+55${customerPhone}` : `+${customerPhone}`,
        },
      };

      if (webhookUrl) {
        checkoutPayload.webhook_url = webhookUrl;
      }

      const apiResponse = await fetch(INFINITEPAY_LINKS_ENDPOINT, {
        method: 'POST',
        headers: buildInfinitePayHeaders(),
        body: JSON.stringify(checkoutPayload),
      });

      const apiData = (await apiResponse.json()) as InfinitePayLinkApiResponse;
      const paymentUrl = apiData.url ?? apiData.checkout_url;

      if (!apiResponse.ok || !paymentUrl) {
        logger.error('Falha ao criar link InfinitePay', {
          orderId,
          status: apiResponse.status,
          apiData,
        });
        await orderRef.update({ paymentStatus: 'failed' });
        res.status(502).json({
          error:
            'Não foi possível gerar o link de pagamento na InfinitePay. Tente novamente ou escolha outra forma de pagamento.',
        });
        return;
      }

      const paymentSlug = apiData.slug ?? apiData.invoice_slug ?? '';
      await orderRef.update({
        paymentUrl,
        ...(paymentSlug ? { paymentSlug } : {}),
      });

      res.status(200).json({
        paymentUrl,
        order: {
          id: orderId,
          orderNumber,
          customerName,
          customerPhone,
          fulfillmentType,
          deliveryAddress,
          items: validatedItems,
          subtotal,
          deliveryFee,
          total,
          paymentMethod: 'infinitepay',
          changeFor: null,
          status: 'pending',
          paymentStatus: 'pending',
          paymentProvider: 'infinitepay',
          paymentUrl,
          createdAt: Date.now(),
        },
      });
    } catch (error) {
      logger.error('Erro inesperado em createInfinitePayLink', error);
      res.status(500).json({
        error: 'Erro interno ao preparar pagamento online.',
      });
    }
  },
);

/**
 * Webhook Server-to-Server da InfinitePay (plano Firebase Blaze).
 * Como o webhook não possui assinatura criptográfica, este handler SEMPRE
 * revalida a transação junto ao endpoint oficial /payment_check antes de
 * marcar o pedido como pago no Firestore via Admin SDK.
 */
export const infinitePayWebhook = onRequest(
  { region: REGION, cors: false, maxInstances: 10 },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Método não permitido.' });
      return;
    }

    try {
      const payload = (req.body ?? {}) as Record<string, unknown>;
      const orderNsu = String(payload.order_nsu ?? '').trim();
      const transactionNsu = String(payload.transaction_nsu ?? '').trim();
      const slug = String(payload.invoice_slug ?? payload.slug ?? '').trim();
      const webhookReceiptUrl = String(payload.receipt_url ?? '').trim();
      const webhookCaptureMethod = String(payload.capture_method ?? '').trim();

      if (!orderNsu || !transactionNsu || !slug) {
        res.status(400).json({
          error: 'Payload incompleto: order_nsu, transaction_nsu e slug são obrigatórios.',
        });
        return;
      }

      const orderRef = db.collection('orders').doc(orderNsu);
      const [orderSnap, storeSnap] = await Promise.all([
        orderRef.get(),
        db.collection('storeConfig').doc('main').get(),
      ]);

      if (!orderSnap.exists) {
        logger.warn('Webhook InfinitePay recebido para pedido inexistente', {
          orderNsu,
        });
        res.status(200).json({ ok: true, ignored: true });
        return;
      }

      const orderData = orderSnap.data() as {
        total?: number;
        paymentStatus?: string;
      };

      if (orderData.paymentStatus === 'paid') {
        res.status(200).json({ ok: true, alreadyPaid: true });
        return;
      }

      const store = (storeSnap.data() ?? {}) as StoreConfigDoc;
      const handle = sanitizeHandle(store.infinitePayHandle);
      if (!handle) {
        logger.error('InfiniteTag não configurada ao processar webhook');
        res.status(500).json({ error: 'InfiniteTag não configurada.' });
        return;
      }

      const checkResult = await verifyPaymentWithInfinitePay({
        handle,
        orderNsu,
        transactionNsu,
        slug,
      });

      const expectedTotal =
        typeof orderData.total === 'number' ? orderData.total : 0;
      const paidAmount =
        typeof checkResult.paid_amount === 'number'
          ? checkResult.paid_amount
          : checkResult.amount;

      const isAmountValid =
        typeof paidAmount !== 'number' || paidAmount >= expectedTotal;

      if (!checkResult.paid || !isAmountValid) {
        logger.warn('Transação InfinitePay ainda não confirmada ou valor divergente', {
          orderNsu,
          checkResult,
          expectedTotal,
        });
        res.status(200).json({ ok: true, paid: false });
        return;
      }

      await orderRef.update({
        paymentStatus: 'paid',
        paymentTransactionNsu: transactionNsu,
        paymentSlug: slug,
        paymentCaptureMethod:
          checkResult.capture_method ?? webhookCaptureMethod ?? 'online',
        ...(checkResult.receipt_url || webhookReceiptUrl
          ? { paymentReceiptUrl: checkResult.receipt_url ?? webhookReceiptUrl }
          : {}),
        paidAt: Date.now(),
      });

      res.status(200).json({ ok: true, paid: true });
    } catch (error) {
      logger.error('Erro ao processar infinitePayWebhook', error);
      res.status(500).json({ error: 'Erro ao validar transação.' });
    }
  },
);

/**
 * Verificação segura acionada pela tela /pedido-confirmado quando o cliente
 * retorna do checkout da InfinitePay. Não retorna PII do pedido (LGPD).
 */
export const checkInfinitePayOrderPayment = onRequest(
  { region: REGION, cors: true, maxInstances: 10 },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Método não permitido.' });
      return;
    }

    try {
      const payload = (req.body ?? {}) as Record<string, unknown>;
      const orderNsu = String(payload.orderNsu ?? '').trim();
      const transactionNsu = String(payload.transactionNsu ?? '').trim();
      const slug = String(payload.slug ?? '').trim();

      if (!orderNsu) {
        res.status(400).json({ error: 'orderNsu obrigatório.' });
        return;
      }

      const orderRef = db.collection('orders').doc(orderNsu);
      const orderSnap = await orderRef.get();

      if (!orderSnap.exists) {
        res.status(404).json({ error: 'Pedido não encontrado.' });
        return;
      }

      const orderData = orderSnap.data() as {
        total?: number;
        paymentStatus?: string;
        paymentCaptureMethod?: string;
        paymentReceiptUrl?: string;
      };

      if (orderData.paymentStatus === 'paid') {
        res.status(200).json({
          paymentStatus: 'paid',
          captureMethod: orderData.paymentCaptureMethod ?? null,
          receiptUrl: orderData.paymentReceiptUrl ?? null,
        });
        return;
      }

      if (!transactionNsu || !slug) {
        res.status(200).json({
          paymentStatus: orderData.paymentStatus ?? 'pending',
          captureMethod: null,
          receiptUrl: null,
        });
        return;
      }

      const storeSnap = await db.collection('storeConfig').doc('main').get();
      const store = (storeSnap.data() ?? {}) as StoreConfigDoc;
      const handle = sanitizeHandle(store.infinitePayHandle);

      if (!handle) {
        res.status(200).json({
          paymentStatus: 'pending',
          captureMethod: null,
          receiptUrl: null,
        });
        return;
      }

      const checkResult = await verifyPaymentWithInfinitePay({
        handle,
        orderNsu,
        transactionNsu,
        slug,
      });

      const expectedTotal =
        typeof orderData.total === 'number' ? orderData.total : 0;
      const paidAmount =
        typeof checkResult.paid_amount === 'number'
          ? checkResult.paid_amount
          : checkResult.amount;
      const isAmountValid =
        typeof paidAmount !== 'number' || paidAmount >= expectedTotal;

      if (checkResult.paid && isAmountValid) {
        await orderRef.update({
          paymentStatus: 'paid',
          paymentTransactionNsu: transactionNsu,
          paymentSlug: slug,
          paymentCaptureMethod: checkResult.capture_method ?? 'online',
          ...(checkResult.receipt_url
            ? { paymentReceiptUrl: checkResult.receipt_url }
            : {}),
          paidAt: Date.now(),
        });

        res.status(200).json({
          paymentStatus: 'paid',
          captureMethod: checkResult.capture_method ?? 'online',
          receiptUrl: checkResult.receipt_url ?? null,
        });
        return;
      }

      res.status(200).json({
        paymentStatus: 'pending',
        captureMethod: null,
        receiptUrl: null,
      });
    } catch (error) {
      logger.error('Erro ao verificar status InfinitePay', error);
      res.status(500).json({ error: 'Não foi possível verificar o pagamento.' });
    }
  },
);
