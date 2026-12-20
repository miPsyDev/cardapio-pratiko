import { z } from 'zod';
import { VALIDATION_LIMITS } from '../config/constants';
import { onlyDigits } from '../utils/normalize';

export const directPaymentMethodSchema = z.enum([
  'pix',
  'credit_card',
  'debit_card',
  'cash',
]);

export const paymentMethodSchema = z.enum([
  'pix',
  'credit_card',
  'debit_card',
  'cash',
  'infinitepay',
]);

export const fulfillmentTypeSchema = z.enum(['delivery', 'pickup']);

export const checkoutFormSchema = z
  .object({
    customerName: z
      .string()
      .trim()
      .min(
        VALIDATION_LIMITS.CUSTOMER_NAME_MIN,
        `Informe seu nome (mínimo ${VALIDATION_LIMITS.CUSTOMER_NAME_MIN} caracteres).`,
      )
      .max(
        VALIDATION_LIMITS.CUSTOMER_NAME_MAX,
        `Nome muito longo (máximo ${VALIDATION_LIMITS.CUSTOMER_NAME_MAX} caracteres).`,
      ),
    customerPhone: z
      .string()
      .transform((val) => onlyDigits(val))
      .pipe(
        z
          .string()
          .min(
            VALIDATION_LIMITS.CUSTOMER_PHONE_MIN,
            'Informe um telefone/WhatsApp válido com DDD.',
          )
          .max(
            VALIDATION_LIMITS.CUSTOMER_PHONE_MAX,
            'Número de telefone inválido.',
          ),
      ),
    fulfillmentType: fulfillmentTypeSchema,
    deliveryAddress: z
      .string()
      .trim()
      .max(
        VALIDATION_LIMITS.DELIVERY_ADDRESS_MAX,
        `Endereço muito longo (máximo ${VALIDATION_LIMITS.DELIVERY_ADDRESS_MAX} caracteres).`,
      ),
    paymentMethod: paymentMethodSchema,
    changeFor: z
      .number()
      .int('Valor do troco inválido.')
      .positive('Informe um valor maior que zero para o troco.')
      .max(VALIDATION_LIMITS.MAX_CHANGE_FOR_CENTS, 'Valor de troco excede o limite.')
      .nullable(),
    website: z.string().max(0, 'Envio inválido.').optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (
      data.fulfillmentType === 'delivery' &&
      data.deliveryAddress.length < VALIDATION_LIMITS.DELIVERY_ADDRESS_MIN
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['deliveryAddress'],
        message: 'Informe o endereço completo para entrega.',
      });
    }

    if (data.paymentMethod !== 'cash' && data.changeFor !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['changeFor'],
        message: 'Troco só pode ser informado para pagamento em dinheiro.',
      });
    }
  });

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;

export const orderItemSchema = z
  .object({
    productId: z.string().min(1),
    productName: z.string().min(1).max(VALIDATION_LIMITS.PRODUCT_NAME_MAX),
    variantId: z.string().min(1).nullable(),
    variantName: z.string().min(1).max(80).nullable(),
    unitPrice: z.number().int().positive(),
    quantity: z
      .number()
      .int()
      .min(VALIDATION_LIMITS.ITEM_QUANTITY_MIN)
      .max(VALIDATION_LIMITS.ITEM_QUANTITY_MAX),
    notes: z.string().max(VALIDATION_LIMITS.ITEM_NOTES_MAX),
    subtotal: z.number().int().positive(),
  })
  .superRefine((item, ctx) => {
    if (item.subtotal !== item.unitPrice * item.quantity) {
      ctx.addIssue({
        code: 'custom',
        path: ['subtotal'],
        message: 'Subtotal do item inconsistente.',
      });
    }
  });

export const newOrderPayloadSchema = z
  .object({
    orderNumber: z
      .string()
      .min(VALIDATION_LIMITS.ORDER_NUMBER_MIN)
      .max(VALIDATION_LIMITS.ORDER_NUMBER_MAX),
    customerName: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.CUSTOMER_NAME_MIN)
      .max(VALIDATION_LIMITS.CUSTOMER_NAME_MAX),
    customerPhone: z
      .string()
      .regex(/^\d+$/)
      .min(VALIDATION_LIMITS.CUSTOMER_PHONE_MIN)
      .max(VALIDATION_LIMITS.CUSTOMER_PHONE_MAX),
    fulfillmentType: fulfillmentTypeSchema,
    deliveryAddress: z.string().max(VALIDATION_LIMITS.DELIVERY_ADDRESS_MAX),
    items: z
      .array(orderItemSchema)
      .min(VALIDATION_LIMITS.ORDER_ITEMS_MIN)
      .max(VALIDATION_LIMITS.ORDER_ITEMS_MAX),
    subtotal: z
      .number()
      .int()
      .positive()
      .max(VALIDATION_LIMITS.MAX_SUBTOTAL_CENTS),
    deliveryFee: z
      .number()
      .int()
      .min(0)
      .max(VALIDATION_LIMITS.MAX_DELIVERY_FEE_CENTS),
    total: z.number().int().positive(),
    paymentMethod: directPaymentMethodSchema,
    changeFor: z
      .number()
      .int()
      .positive()
      .max(VALIDATION_LIMITS.MAX_CHANGE_FOR_CENTS)
      .nullable(),
    status: z.literal('pending'),
  })
  .superRefine((data, ctx) => {
    if (
      data.fulfillmentType === 'delivery' &&
      data.deliveryAddress.length < VALIDATION_LIMITS.DELIVERY_ADDRESS_MIN
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['deliveryAddress'],
        message: 'Endereço obrigatório para entrega.',
      });
    }

    const calculatedSubtotal = data.items.reduce((sum, item) => sum + item.subtotal, 0);
    if (data.subtotal !== calculatedSubtotal) {
      ctx.addIssue({
        code: 'custom',
        path: ['subtotal'],
        message: 'Subtotal não confere com a soma dos itens.',
      });
    }

    if (data.total !== data.subtotal + data.deliveryFee) {
      ctx.addIssue({
        code: 'custom',
        path: ['total'],
        message: 'Total não confere com subtotal + taxa de entrega.',
      });
    }

    if (data.changeFor !== null && data.changeFor < data.total) {
      ctx.addIssue({
        code: 'custom',
        path: ['changeFor'],
        message: 'O valor para troco deve ser maior ou igual ao total do pedido.',
      });
    }
  });
