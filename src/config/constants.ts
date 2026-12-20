export const COLLECTIONS = {
  ADMINS: 'admins',
  STORE_CONFIG: 'storeConfig',
  CATEGORIES: 'categories',
  PRODUCTS: 'products',
  ORDERS: 'orders',
} as const;

export const STORE_CONFIG_DOC_ID = 'main';

export const CATALOG_STALE_TIME_MS = 5 * 60 * 1000;
export const ADMIN_ORDERS_LIMIT = 50;
export const CHECKOUT_COOLDOWN_MS = 30 * 1000;
export const CART_STORAGE_KEY = 'cardapio-pratiko:cart:v1';

export const VALIDATION_LIMITS = {
  CATEGORY_NAME_MAX: 60,
  CATEGORY_SLUG_MAX: 80,
  PRODUCT_NAME_MAX: 100,
  PRODUCT_DESCRIPTION_MAX: 500,
  ORDER_NUMBER_MIN: 4,
  ORDER_NUMBER_MAX: 20,
  CUSTOMER_NAME_MIN: 2,
  CUSTOMER_NAME_MAX: 80,
  CUSTOMER_PHONE_MIN: 10,
  CUSTOMER_PHONE_MAX: 15,
  DELIVERY_ADDRESS_MIN: 5,
  DELIVERY_ADDRESS_MAX: 250,
  ORDER_ITEMS_MIN: 1,
  ORDER_ITEMS_MAX: 30,
  ITEM_QUANTITY_MIN: 1,
  ITEM_QUANTITY_MAX: 50,
  ITEM_NOTES_MAX: 200,
  MAX_SUBTOTAL_CENTS: 5_000_000,
  MAX_DELIVERY_FEE_CENTS: 500_000,
  MAX_CHANGE_FOR_CENTS: 5_000_000,
} as const;

export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;
export const LOGO_HORIZONTAL_URL = '/assets/logo-kitandellas-horizontal-fiel.png';
export const LOGO_EMBLEM_URL = '/assets/logo-kitandellas-equilibrada.png';
export const PRODUCT_ASSETS_BASE_PATH = '/assets/products';
export const PLACEHOLDER_PRODUCT_IMAGE = '/assets/placeholder-produto.svg';

/**
 * Endpoints opcionais das Cloud Functions (requer plano Firebase Blaze).
 * Quando vazios (plano Spark), o checkout mantém apenas Pix Copia e Cola,
 * cartão na maquininha e dinheiro.
 */
export const INFINITEPAY_CONFIG = {
  HANDLE_MAX_LENGTH: 60,
  CREATE_LINK_FUNCTION_URL:
    import.meta.env.VITE_INFINITEPAY_CREATE_LINK_URL?.trim() ?? '',
  CHECK_PAYMENT_FUNCTION_URL:
    import.meta.env.VITE_INFINITEPAY_CHECK_PAYMENT_URL?.trim() ?? '',
  PENDING_ORDER_STORAGE_KEY: 'cardapio-pratiko:pendingInfinitePayOrder:v1',
} as const;

/**
 * Dados institucionais confirmados da implantação inicial (A Kitandellas).
 * Valores comerciais pendentes (WhatsApp, horários, taxa de entrega, pedido mínimo e Pix)
 * permanecem vazios/zerados até configuração humana no painel /admin/configuracoes.
 */
export const STORE_INSTITUTIONAL_DEFAULTS = {
  name: 'A Kitandellas Lanchonete Caseira',
  legalName: '68.838.881 MICHELLE VIEIRA DE OLIVEIRA',
  cnpj: '68.838.881/0001-58',
  address: '10A Avenida Presidente Vargas, 788, Centro, Goiatuba - GO, CEP 75600-000',
  orderPrefix: 'KIT',
} as const;
