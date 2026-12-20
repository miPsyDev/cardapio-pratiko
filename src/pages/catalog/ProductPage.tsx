import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Minus, Plus, Users } from 'lucide-react';
import { CartBar } from '../../components/catalog/CartBar';
import { ProductImage } from '../../components/catalog/ProductImage';
import { StoreFooter } from '../../components/catalog/StoreFooter';
import { StoreHeader } from '../../components/catalog/StoreHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { VALIDATION_LIMITS } from '../../config/constants';
import {
  usePublicProductBySlug,
  useStoreConfig,
} from '../../hooks/useCatalogData';
import { DEFAULT_STORE_CONFIG } from '../../services/storeService';
import { selectCartItemCount, useCartStore } from '../../stores/useCartStore';
import type { ProductVariant } from '../../types/catalog';
import {
  formatPriceNumber,
  getDiscountPercentage,
  getEffectivePrice,
  hasValidPromoPrice,
} from '../../utils/currency';

export function ProductPage() {
  const { productSlug } = useParams<{ productSlug: string }>();
  const navigate = useNavigate();

  const storeQuery = useStoreConfig();
  const productQuery = usePublicProductBySlug(productSlug);
  const addItem = useCartStore((state) => state.addItem);
  const cartCount = useCartStore((state) => selectCartItemCount(state.items));

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const store = storeQuery.data ?? DEFAULT_STORE_CONFIG;
  const product = productQuery.data ?? null;

  const variants = product?.hasVariants ? (product.variants ?? []) : [];
  const selectedVariant: ProductVariant | null =
    variants.find((v) => v.id === selectedVariantId) ?? null;

  const unitPrice = product
    ? selectedVariant
      ? getEffectivePrice(selectedVariant.price, selectedVariant.promotionalPrice)
      : getEffectivePrice(product.price, product.promotionalPrice)
    : 0;

  const discountPercent = product
    ? selectedVariant
      ? getDiscountPercentage(selectedVariant.price, selectedVariant.promotionalPrice)
      : getDiscountPercentage(product.price, product.promotionalPrice)
    : null;

  const handleAdd = () => {
    if (!product) return;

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
      setError(result.error ?? 'Não foi possível adicionar o produto.');
      return;
    }

    setError(null);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 2500);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <StoreHeader store={store} />

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao cardápio
        </Link>

        {productQuery.isLoading ? (
          <div className="mt-4 space-y-4">
            <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : !product ? (
          <div className="mt-6 rounded-2xl border border-border-soft bg-surface-card p-8 text-center">
            <h1 className="text-base font-bold text-ink">
              Produto não encontrado
            </h1>
            <p className="mt-1 text-xs text-ink-muted">
              Este item pode estar temporariamente indisponível ou removido.
            </p>
            <Button className="mt-4" onClick={() => navigate('/')}>
              Ver cardápio completo
            </Button>
          </div>
        ) : (
          <article className="mt-4 space-y-5 rounded-3xl border border-border-soft bg-surface-card p-4 shadow-sm sm:p-6">
            <ProductImage
              src={product.imageUrl}
              slug={product.slug}
              alt={product.name}
              aspect="4/3"
              className="w-full rounded-2xl"
            />

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {!product.available && <Badge tone="danger">Esgotado</Badge>}
                {product.available && discountPercent && (
                  <Badge tone="discount">-{discountPercent}% OFF</Badge>
                )}
                {product.servesCount && product.servesCount > 0 && (
                  <Badge tone="brand">
                    <Users className="h-3.5 w-3.5" />
                    Serve {product.servesCount}{' '}
                    {product.servesCount === 1 ? 'pessoa' : 'pessoas'}
                  </Badge>
                )}
              </div>

              <h1 className="text-xl font-extrabold text-ink sm:text-2xl">
                {product.name}
              </h1>

              {product.description && (
                <p className="text-sm leading-relaxed text-ink-muted">
                  {product.description}
                </p>
              )}

              {!product.hasVariants && (
                <div className="flex items-baseline gap-2 pt-1">
                  <span className="text-xl font-extrabold text-brand-primary tabular-nums">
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
                        className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 transition ${
                          !variant.available
                            ? 'cursor-not-allowed border-border-soft bg-stone-100 opacity-60'
                            : isSelected
                              ? 'border-brand-primary bg-brand-accent/40 ring-1 ring-brand-primary'
                              : 'border-border-soft hover:border-brand-secondary'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name={`page-variant-${product.id}`}
                            disabled={!variant.available || !product.available}
                            checked={isSelected}
                            onChange={() => {
                              setSelectedVariantId(variant.id);
                              setError(null);
                            }}
                            className="h-4 w-4 accent-brand-primary"
                          />
                          <span className="text-sm font-semibold text-ink">
                            {variant.name}
                            {!variant.available && (
                              <span className="ml-2 text-xs text-red-700">
                                (Esgotado)
                              </span>
                            )}
                          </span>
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
                  htmlFor="page-product-notes"
                  className="text-sm font-semibold text-ink"
                >
                  Observações
                </label>
                <span className="text-xs text-ink-muted">
                  {notes.length}/{VALIDATION_LIMITS.ITEM_NOTES_MAX}
                </span>
              </div>
              <textarea
                id="page-product-notes"
                rows={2}
                maxLength={VALIDATION_LIMITS.ITEM_NOTES_MAX}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: tirar cebola, caprichar no molho..."
                className="w-full rounded-xl border border-border-soft bg-surface px-3 py-2 text-sm text-ink focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 focus:outline-none"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            {addedFeedback && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  Item adicionado à sacola!
                </span>
                <Link to="/checkout" className="underline">
                  Ir para sacola
                </Link>
              </div>
            )}

            <div className="flex items-center gap-3 border-t border-border-soft pt-3">
              <div className="flex items-center rounded-xl border border-border-soft bg-surface">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1 || !product.available}
                  aria-label="Diminuir quantidade"
                  className="flex h-11 w-10 cursor-pointer items-center justify-center text-ink disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-sm font-bold tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) =>
                      Math.min(VALIDATION_LIMITS.ITEM_QUANTITY_MAX, q + 1),
                    )
                  }
                  disabled={!product.available}
                  aria-label="Aumentar quantidade"
                  className="flex h-11 w-10 cursor-pointer items-center justify-center text-ink disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <Button
                fullWidth
                size="lg"
                disabled={
                  !product.available ||
                  (product.hasVariants && !selectedVariant?.available)
                }
                onClick={handleAdd}
                className="tabular-nums"
              >
                {!product.available
                  ? 'Produto esgotado'
                  : product.hasVariants && !selectedVariant
                    ? 'Escolha uma opção'
                    : `Adicionar • ${formatPriceNumber(unitPrice * quantity)}`}
              </Button>
            </div>
          </article>
        )}
      </main>

      <StoreFooter store={store} hasCartBar={cartCount > 0} />
      <CartBar />
    </div>
  );
}
