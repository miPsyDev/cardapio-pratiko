import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CART_STORAGE_KEY, VALIDATION_LIMITS } from '../config/constants';
import type { Product, ProductVariant } from '../types/catalog';
import { getEffectivePrice } from '../utils/currency';
import { normalizeText } from '../utils/normalize';

export interface CartItem {
  key: string;
  productId: string;
  productName: string;
  productSlug?: string;
  imageUrl: string;
  variantId: string | null;
  variantName: string | null;
  unitPrice: number;
  quantity: number;
  notes: string;
}

export interface AddToCartPayload {
  product: Product;
  variant?: ProductVariant | null;
  quantity?: number;
  notes?: string;
}

export interface CartReconciliationReport {
  removedItems: Array<{ productName: string; variantName: string | null; reason: string }>;
  priceUpdatedItems: Array<{
    productName: string;
    variantName: string | null;
    oldPrice: number;
    newPrice: number;
  }>;
  hasChanges: boolean;
}

interface CartStoreState {
  items: CartItem[];
  addItem: (payload: AddToCartPayload) => { ok: boolean; error?: string };
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
  reconcileWithCatalog: (products: Product[]) => CartReconciliationReport;
}

export function buildCartItemKey(
  productId: string,
  variantId: string | null,
  notes: string,
): string {
  const normalizedNotes = normalizeText(notes);
  return `${productId}__${variantId ?? 'base'}__${normalizedNotes}`;
}

export const useCartStore = create<CartStoreState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: ({ product, variant = null, quantity = 1, notes = '' }) => {
        if (!product.active || !product.available) {
          return { ok: false, error: 'Este produto está indisponível no momento.' };
        }

        if (product.hasVariants) {
          if (!variant) {
            return { ok: false, error: 'Selecione uma opção antes de adicionar.' };
          }
          if (!variant.available) {
            return { ok: false, error: 'Esta opção está esgotada no momento.' };
          }
        }

        const safeQty = Math.min(
          Math.max(Math.trunc(quantity), VALIDATION_LIMITS.ITEM_QUANTITY_MIN),
          VALIDATION_LIMITS.ITEM_QUANTITY_MAX,
        );
        const sanitizedNotes = notes.trim().slice(0, VALIDATION_LIMITS.ITEM_NOTES_MAX);
        const variantId = variant ? variant.id : null;
        const key = buildCartItemKey(product.id, variantId, sanitizedNotes);

        const unitPrice = variant
          ? getEffectivePrice(variant.price, variant.promotionalPrice)
          : getEffectivePrice(product.price, product.promotionalPrice);

        const currentItems = get().items;
        const existingIndex = currentItems.findIndex((item) => item.key === key);

        if (existingIndex >= 0) {
          const updated = currentItems.map((item, idx) =>
            idx === existingIndex
              ? {
                  ...item,
                  unitPrice,
                  quantity: Math.min(
                    item.quantity + safeQty,
                    VALIDATION_LIMITS.ITEM_QUANTITY_MAX,
                  ),
                }
              : item,
          );
          set({ items: updated });
          return { ok: true };
        }

        if (currentItems.length >= VALIDATION_LIMITS.ORDER_ITEMS_MAX) {
          return {
            ok: false,
            error: `Limite máximo de ${VALIDATION_LIMITS.ORDER_ITEMS_MAX} itens diferentes por pedido.`,
          };
        }

        const newItem: CartItem = {
          key,
          productId: product.id,
          productName: product.name,
          productSlug: product.slug,
          imageUrl: product.imageUrl,
          variantId,
          variantName: variant ? variant.name : null,
          unitPrice,
          quantity: safeQty,
          notes: sanitizedNotes,
        };

        set({ items: [...currentItems, newItem] });
        return { ok: true };
      },

      updateQuantity: (key, quantity) => {
        if (quantity <= 0) {
          set({ items: get().items.filter((item) => item.key !== key) });
          return;
        }

        const clamped = Math.min(
          Math.trunc(quantity),
          VALIDATION_LIMITS.ITEM_QUANTITY_MAX,
        );

        set({
          items: get().items.map((item) =>
            item.key === key ? { ...item, quantity: clamped } : item,
          ),
        });
      },

      removeItem: (key) => {
        set({ items: get().items.filter((item) => item.key !== key) });
      },

      clearCart: () => {
        set({ items: [] });
      },

      reconcileWithCatalog: (products) => {
        const productMap = new Map(products.map((product) => [product.id, product]));
        const removedItems: CartReconciliationReport['removedItems'] = [];
        const priceUpdatedItems: CartReconciliationReport['priceUpdatedItems'] = [];
        const nextItems: CartItem[] = [];

        for (const item of get().items) {
          const liveProduct = productMap.get(item.productId);

          if (!liveProduct || !liveProduct.active) {
            removedItems.push({
              productName: item.productName,
              variantName: item.variantName,
              reason: 'Produto não está mais disponível no cardápio.',
            });
            continue;
          }

          if (!liveProduct.available) {
            removedItems.push({
              productName: liveProduct.name,
              variantName: item.variantName,
              reason: 'Produto esgotado no momento.',
            });
            continue;
          }

          if (liveProduct.hasVariants) {
            const liveVariant = liveProduct.variants?.find(
              (v) => v.id === item.variantId,
            );
            if (!liveVariant || !liveVariant.available) {
              removedItems.push({
                productName: liveProduct.name,
                variantName: item.variantName,
                reason: 'Opção selecionada esgotou ou foi alterada.',
              });
              continue;
            }

            const livePrice = getEffectivePrice(
              liveVariant.price,
              liveVariant.promotionalPrice,
            );
            if (livePrice !== item.unitPrice) {
              priceUpdatedItems.push({
                productName: liveProduct.name,
                variantName: liveVariant.name,
                oldPrice: item.unitPrice,
                newPrice: livePrice,
              });
            }

            nextItems.push({
              ...item,
              productName: liveProduct.name,
              productSlug: liveProduct.slug,
              imageUrl: liveProduct.imageUrl,
              variantName: liveVariant.name,
              unitPrice: livePrice,
            });
            continue;
          }

          const livePrice = getEffectivePrice(
            liveProduct.price,
            liveProduct.promotionalPrice,
          );
          if (livePrice !== item.unitPrice) {
            priceUpdatedItems.push({
              productName: liveProduct.name,
              variantName: null,
              oldPrice: item.unitPrice,
              newPrice: livePrice,
            });
          }

          nextItems.push({
            ...item,
            productName: liveProduct.name,
            productSlug: liveProduct.slug,
            imageUrl: liveProduct.imageUrl,
            variantId: null,
            variantName: null,
            unitPrice: livePrice,
          });
        }

        const hasChanges =
          removedItems.length > 0 || priceUpdatedItems.length > 0;

        set({ items: nextItems });

        return {
          removedItems,
          priceUpdatedItems,
          hasChanges,
        };
      },
    }),
    {
      name: CART_STORAGE_KEY,
      partialize: (state) => ({ items: state.items }),
    },
  ),
);

export function selectCartSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
}

export function selectCartItemCount(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}
