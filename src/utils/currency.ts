import type { Product } from '../types/catalog';

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatCentsToBRL(cents: number): string {
  const safeCents = Number.isFinite(cents) ? cents : 0;
  return brlFormatter.format(safeCents / 100);
}

/**
 * Formata centavos no padrão brasileiro sem o prefixo "R$" (ex.: 400 -> "4,00",
 * 990 -> "9,90", 125000 -> "1.250,00"), independente de ICU/locale do navegador.
 */
export function formatPriceNumber(cents: number): string {
  const safeCents = Number.isFinite(cents) ? Math.round(cents) : 0;
  const isNegative = safeCents < 0;
  const absCents = Math.abs(safeCents);
  const whole = Math.floor(absCents / 100);
  const fraction = String(absCents % 100).padStart(2, '0');
  const wholeFormatted = whole
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${isNegative ? '-' : ''}${wholeFormatted},${fraction}`;
}

/** Alias mantido para compatibilidade com chamadas existentes na vitrine. */
export const formatCentsToPrice = formatPriceNumber;

export function parseBRLToCents(input: string): number | null {
  const cleaned = input.replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return null;

  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;

  return Math.round(parsed * 100);
}

export function hasValidPromoPrice(
  price: number,
  promotionalPrice?: number | null,
): promotionalPrice is number {
  return (
    typeof promotionalPrice === 'number' &&
    Number.isInteger(promotionalPrice) &&
    promotionalPrice > 0 &&
    promotionalPrice < price
  );
}

export function getEffectivePrice(
  price: number,
  promotionalPrice?: number | null,
): number {
  return hasValidPromoPrice(price, promotionalPrice) ? promotionalPrice : price;
}

export function getDiscountPercentage(
  price: number,
  promotionalPrice?: number | null,
): number | null {
  if (!hasValidPromoPrice(price, promotionalPrice) || price <= 0) {
    return null;
  }

  const discount = Math.round(((price - promotionalPrice) / price) * 100);
  return discount > 0 ? discount : null;
}

export interface ProductDisplayPricing {
  currentPrice: number;
  originalPrice: number | null;
  discountPercent: number | null;
  startsFrom: boolean;
}

export function getProductDisplayPricing(
  product: Pick<Product, 'price' | 'promotionalPrice' | 'hasVariants' | 'variants'>,
): ProductDisplayPricing {
  if (product.hasVariants && product.variants && product.variants.length > 0) {
    const pool = product.variants.some((v) => v.available)
      ? product.variants.filter((v) => v.available)
      : product.variants;

    const lowestVariant = pool.reduce((best, current) => {
      const bestPrice = getEffectivePrice(best.price, best.promotionalPrice);
      const currentPrice = getEffectivePrice(current.price, current.promotionalPrice);
      return currentPrice < bestPrice ? current : best;
    }, pool[0]);

    const currentPrice = getEffectivePrice(
      lowestVariant.price,
      lowestVariant.promotionalPrice,
    );
    const hasPromo = hasValidPromoPrice(
      lowestVariant.price,
      lowestVariant.promotionalPrice,
    );

    return {
      currentPrice,
      originalPrice: hasPromo ? lowestVariant.price : null,
      discountPercent: getDiscountPercentage(
        lowestVariant.price,
        lowestVariant.promotionalPrice,
      ),
      startsFrom: pool.length > 1,
    };
  }

  const currentPrice = getEffectivePrice(product.price, product.promotionalPrice);
  const hasPromo = hasValidPromoPrice(product.price, product.promotionalPrice);

  return {
    currentPrice,
    originalPrice: hasPromo ? product.price : null,
    discountPercent: getDiscountPercentage(product.price, product.promotionalPrice),
    startsFrom: false,
  };
}
