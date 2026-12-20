import { z } from 'zod';
import { INFINITEPAY_CONFIG, VALIDATION_LIMITS } from '../config/constants';
import { isValidProductImageUrl } from '../utils/imageValidation';
import { onlyDigits } from '../utils/normalize';
import { paymentMethodSchema } from './checkoutSchema';

export const loginSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.'),
  password: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres.'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Informe o nome da categoria.')
    .max(
      VALIDATION_LIMITS.CATEGORY_NAME_MAX,
      `Máximo de ${VALIDATION_LIMITS.CATEGORY_NAME_MAX} caracteres.`,
    ),
  slug: z
    .string()
    .trim()
    .min(2, 'Informe o slug da categoria.')
    .max(
      VALIDATION_LIMITS.CATEGORY_SLUG_MAX,
      `Máximo de ${VALIDATION_LIMITS.CATEGORY_SLUG_MAX} caracteres.`,
    )
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use apenas letras minúsculas, números e hífens.'),
  order: z.number().int('Ordem deve ser um número inteiro.').min(0, 'Ordem mínima é 0.'),
  active: z.boolean(),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export const productVariantSchema = z
  .object({
    id: z.string().trim().min(1, 'ID da variação obrigatório.'),
    name: z.string().trim().min(1, 'Informe o nome da variação.').max(60),
    price: z
      .number()
      .int('Preço deve estar em centavos.')
      .positive('Informe um preço maior que zero.'),
    promotionalPrice: z
      .number()
      .int('Preço promocional deve estar em centavos.')
      .positive('Preço promocional deve ser maior que zero.')
      .nullable()
      .optional(),
    available: z.boolean(),
  })
  .superRefine((variant, ctx) => {
    if (
      typeof variant.promotionalPrice === 'number' &&
      variant.promotionalPrice >= variant.price
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['promotionalPrice'],
        message: 'Preço promocional deve ser menor que o preço normal.',
      });
    }
  });

export const productFormSchema = z
  .object({
    categoryId: z.string().trim().min(1, 'Selecione uma categoria.'),
    name: z
      .string()
      .trim()
      .min(2, 'Informe o nome do produto.')
      .max(
        VALIDATION_LIMITS.PRODUCT_NAME_MAX,
        `Máximo de ${VALIDATION_LIMITS.PRODUCT_NAME_MAX} caracteres.`,
      ),
    slug: z
      .string()
      .trim()
      .min(2, 'Informe o slug do produto.')
      .max(VALIDATION_LIMITS.CATEGORY_SLUG_MAX)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use apenas letras minúsculas, números e hífens.'),
    description: z
      .string()
      .trim()
      .max(
        VALIDATION_LIMITS.PRODUCT_DESCRIPTION_MAX,
        `Máximo de ${VALIDATION_LIMITS.PRODUCT_DESCRIPTION_MAX} caracteres.`,
      ),
    imageUrl: z
      .string()
      .trim()
      .refine(
        (val) => isValidProductImageUrl(val),
        'Use uma URL https:// válida (.jpg, .jpeg, .png, .webp) ou caminho /assets/...',
      ),
    price: z
      .number()
      .int('Preço deve estar em centavos.')
      .positive('Informe um preço maior que zero.'),
    promotionalPrice: z
      .number()
      .int('Preço promocional deve estar em centavos.')
      .positive('Preço promocional deve ser maior que zero.')
      .nullable()
      .optional(),
    hasVariants: z.boolean(),
    variantLabel: z.string().trim().max(60).optional(),
    variants: z.array(productVariantSchema).optional(),
    servesCount: z.number().int().min(1).max(50).nullable().optional(),
    isFeatured: z.boolean(),
    isDailySpecial: z.boolean(),
    available: z.boolean(),
    active: z.boolean(),
    order: z.number().int().min(0),
  })
  .superRefine((product, ctx) => {
    if (
      typeof product.promotionalPrice === 'number' &&
      product.promotionalPrice >= product.price
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['promotionalPrice'],
        message: 'Preço promocional deve ser menor que o preço normal.',
      });
    }

    if (product.hasVariants && (!product.variants || product.variants.length === 0)) {
      ctx.addIssue({
        code: 'custom',
        path: ['variants'],
        message: 'Adicione pelo menos uma variação quando o produto possui variações.',
      });
    }
  });

export type ProductFormValues = z.infer<typeof productFormSchema>;

export const storeConfigSchema = z
  .object({
    name: z.string().trim().min(2, 'Informe o nome da loja.').max(100),
    legalName: z.string().trim().min(2, 'Informe a razão social.').max(120),
    cnpj: z.string().trim().min(11, 'Informe o CNPJ.').max(20),
    whatsappNumber: z
      .string()
      .transform((val) => onlyDigits(val))
      .pipe(
        z
          .string()
          .refine(
            (val) => val.length === 0 || (val.length >= 10 && val.length <= 15),
            'Informe apenas dígitos com DDI/DDD (ex.: 5564999999999) ou deixe em branco.',
          ),
      ),
    address: z.string().trim().min(5, 'Informe o endereço da loja.').max(250),
    openingHoursText: z.string().trim().max(250),
    isOpen: z.boolean(),
    deliveryEnabled: z.boolean(),
    pickupEnabled: z.boolean(),
    deliveryFee: z
      .number()
      .int()
      .min(0, 'Taxa não pode ser negativa.')
      .max(VALIDATION_LIMITS.MAX_DELIVERY_FEE_CENTS),
    minOrderValue: z
      .number()
      .int()
      .min(0, 'Pedido mínimo não pode ser negativo.')
      .max(VALIDATION_LIMITS.MAX_SUBTOTAL_CENTS),
    paymentMethods: z
      .array(paymentMethodSchema)
      .min(1, 'Selecione pelo menos uma forma de pagamento.'),
    pixKey: z.string().trim().max(140),
    infinitePayHandle: z
      .string()
      .trim()
      .transform((val) => val.replace(/^\$+/, '').trim())
      .pipe(
        z
          .string()
          .max(
            INFINITEPAY_CONFIG.HANDLE_MAX_LENGTH,
            `Máximo de ${INFINITEPAY_CONFIG.HANDLE_MAX_LENGTH} caracteres.`,
          )
          .refine(
            (val) => val.length === 0 || /^[a-zA-Z0-9._-]{2,60}$/.test(val),
            'Informe apenas sua InfiniteTag sem o símbolo $ (letras, números, ponto, _ ou -).',
          ),
      ),
  })
  .superRefine((config, ctx) => {
    if (!config.deliveryEnabled && !config.pickupEnabled) {
      ctx.addIssue({
        code: 'custom',
        path: ['deliveryEnabled'],
        message: 'Ative pelo menos uma modalidade (Entrega ou Retirada).',
      });
    }
  });

export type StoreConfigFormValues = z.infer<typeof storeConfigSchema>;
