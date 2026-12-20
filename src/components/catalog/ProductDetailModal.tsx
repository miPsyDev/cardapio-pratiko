import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Minus, Plus, Users } from 'lucide-react';
import { VALIDATION_LIMITS } from '../../config/constants';
import type { Product, ProductVariant } from '../../types/catalog';
import { useCartStore } from '../../stores/useCartStore';
import {
  formatPriceNumber,
  getDiscountPercentage,
  getEffectivePrice,
  hasValidPromoPrice,
} from '../../utils/currency';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { ProductImage } from './ProductImage';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductDetailModal({ product, onClose }: ProductDetailModalProps) {
  const addItem = useCartStore((state) => state.addItem);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    setSelectedVariantId(null);
    setQuantity(1);
    setNotes('');
    setError(null);
  }, [product]);

  if (!product) return null;

  const variants = product.hasVariants ? (product.variants ?? []) : [];
  const selectedVariant: ProductVariant | null =
    variants.find((v) => v.id === selectedVariantId) ?? null;

  const unitPrice = selectedVariant
    ? getEffectivePrice(selectedVariant.price, selectedVariant.promotionalPrice)
    : getEffectivePrice(product.price, product.promotionalPrice);

  const discountPercent = selectedVariant
    ? getDiscountPercentage(selectedVariant.price, selectedVariant.promotionalPrice)
    : getDiscountPercentage(product.price, product.promotionalPrice);

  const isSoldOut = !product.available;
  const canAdd =
    !isSoldOut && (!product.hasVariants || Boolean(selectedVariant?.available));

  const handleAdd = () => {
    if (product.hasVariants && !selectedVariant) {
      setError('Selecione uma opção obrigatória antes de adicionar.');
      return;
    }

    const result = addItem({
      product,
      variant: selectedVariant,
      quantity,
      notes,
    });

    if (!result.ok) {
      setError(result.error ?? 'Não foi possível adicionar o item.');
      return;
    }

    onClose();
  };

  return (
    <Modal open={Boolean(product)} onClose={onClose} title={product.name}>
      <div className="space-y-4 p-4 sm:p-5">
        <ProductImage
          src={product.imageUrl}
          slug={product.slug}
          alt={product.name}
          aspect="4/3"
          className="w-full rounded-2xl"
        />

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {isSoldOut && <Badge tone="danger">Esgotado</Badge>}
            {!isSoldOut && discountPercent && (
              <Badge tone="discount">-{discountPercent}% OFF</Badge>
            )}
            {product.servesCount && product.servesCount > 0 && (
              <Badge tone="brand">
                <Users className="h-3.5 w-3.5" />
                Serve {product.servesCount}{' '}
                {product.servesCount === 1 ? 'pessoa' : 'pessoas'}
              </Badge>
            )}
            <Link
              to={`/p/${product.slug}`}
              onClick={onClose}
              className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
            >
              Página do item
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>

          {product.description && (
            <p className="text-sm leading-relaxed text-ink-muted">
              {product.description}
            </p>
          )}

          {!product.hasVariants && (
            <div className="flex items-baseline gap-2 pt-1">
              <span className="text-lg font-extrabold text-brand-primary tabular-nums">
                {formatPriceNumber(unitPrice)}
              </span>
              {hasValidPromoPrice(product.price, product.promotionalPrice) && (
                <span className="text-sm text-ink-muted line-through tabular-nums">
                  {formatPriceNumber(product.price)}
                </span>
              )}
            </div>
          )}
        </div>

        {product.hasVariants && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-ink">
                {product.variantLabel || 'Escolha uma opção'}
              </p>
              <Badge tone="warning">Obrigatório</Badge>
            </div>

            <div className="space-y-2">
              {variants.map((variant) => {
                const variantPrice = getEffectivePrice(
                  variant.price,
                  variant.promotionalPrice,
                );
                const variantPromo = hasValidPromoPrice(
                  variant.price,
                  variant.promotionalPrice,
                );
                const isSelected = selectedVariantId === variant.id;

                return (
                  <label
                    key={variant.id}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition ${
                      !variant.available
                        ? 'cursor-not-allowed border-border-soft bg-stone-100 opacity-60'
                        : isSelected
                          ? 'border-brand-primary bg-brand-accent/40 ring-1 ring-brand-primary'
                          : 'border-border-soft bg-surface-card hover:border-brand-secondary'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name={`variant-${product.id}`}
                        disabled={!variant.available || isSoldOut}
                        checked={isSelected}
                        onChange={() => {
                          setSelectedVariantId(variant.id);
                          setError(null);
                        }}
                        className="h-4 w-4 accent-brand-primary"
                      />
                      <div>
                        <span className="text-sm font-semibold text-ink">
                          {variant.name}
                        </span>
                        {!variant.available && (
                          <span className="ml-2 text-xs font-semibold text-red-700">
                            (Esgotado)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-sm font-bold text-brand-primary tabular-nums">
                        {formatPriceNumber(variantPrice)}
                      </span>
                      {variantPromo && (
                        <span className="ml-1.5 text-xs text-ink-muted line-through tabular-nums">
                          {formatPriceNumber(variant.price)}
                        </span>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label
              htmlFor="product-notes"
              className="text-sm font-semibold text-ink"
            >
              Alguma observação?
            </label>
            <span className="text-xs text-ink-muted">
              {notes.length}/{VALIDATION_LIMITS.ITEM_NOTES_MAX}
            </span>
          </div>
          <textarea
            id="product-notes"
            rows={2}
            maxLength={VALIDATION_LIMITS.ITEM_NOTES_MAX}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex.: sem cebola, molho à parte..."
            className="w-full rounded-xl border border-border-soft bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted/75 focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 focus:outline-none"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-red-700">
            {error}
          </p>
        )}

        <div className="flex items-center gap-3 border-t border-border-soft pt-3">
          <div className="flex items-center rounded-xl border border-border-soft bg-surface">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1 || isSoldOut}
              aria-label="Diminuir quantidade"
              className="flex h-11 w-10 cursor-pointer items-center justify-center text-ink disabled:opacity-40"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-8 text-center text-sm font-bold text-ink tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() =>
                setQuantity((q) =>
                  Math.min(VALIDATION_LIMITS.ITEM_QUANTITY_MAX, q + 1),
                )
              }
              disabled={isSoldOut}
              aria-label="Aumentar quantidade"
              className="flex h-11 w-10 cursor-pointer items-center justify-center text-ink disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <Button
            fullWidth
            size="lg"
            disabled={!canAdd}
            onClick={handleAdd}
            className="tabular-nums"
          >
            {isSoldOut
              ? 'Produto esgotado'
              : product.hasVariants && !selectedVariant
                ? 'Escolha uma opção'
                : `Adicionar • ${formatPriceNumber(unitPrice * quantity)}`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
