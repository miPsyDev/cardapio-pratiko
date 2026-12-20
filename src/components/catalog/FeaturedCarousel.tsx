import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus, Users } from 'lucide-react';
import {
  LOGO_EMBLEM_URL,
  PLACEHOLDER_PRODUCT_IMAGE,
  VALIDATION_LIMITS,
} from '../../config/constants';
import { buildCartItemKey, useCartStore } from '../../stores/useCartStore';
import type { Product } from '../../types/catalog';
import { formatPriceNumber, getProductDisplayPricing } from '../../utils/currency';
import { getProductImageCandidates } from '../../utils/imageValidation';
import { normalizeText } from '../../utils/normalize';
import { Badge } from '../ui/Badge';

interface FeaturedCarouselProps {
  products: Product[];
  onOpenDetail: (product: Product) => void;
}

interface FeaturedCarouselCardProps {
  product: Product;
  onOpenDetail: (product: Product) => void;
}

function getCleanDescription(name: string, description?: string | null): string {
  const trimmed = (description ?? '').trim();
  if (!trimmed || /^[-–—•·.,\s]+$/.test(trimmed)) {
    return '';
  }
  if (normalizeText(trimmed) === normalizeText(name)) {
    return '';
  }
  return trimmed;
}

function FeaturedCarouselCard({
  product,
  onOpenDetail,
}: FeaturedCarouselCardProps) {
  const addItem = useCartStore((state) => state.addItem);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const simpleCartKey = useMemo(
    () => buildCartItemKey(product.id, null, ''),
    [product.id],
  );
  const cartItem = useCartStore((state) =>
    product.hasVariants
      ? undefined
      : state.items.find((item) => item.key === simpleCartKey),
  );

  const imageCandidates = useMemo(() => {
    const raw = getProductImageCandidates(product.imageUrl, {
      slug: product.slug,
    });
    const ordered: string[] = [];
    for (const url of raw) {
      if (url === PLACEHOLDER_PRODUCT_IMAGE) {
        if (!ordered.includes(LOGO_EMBLEM_URL)) {
          ordered.push(LOGO_EMBLEM_URL);
        }
      }
      if (!ordered.includes(url)) {
        ordered.push(url);
      }
    }
    if (!ordered.includes(LOGO_EMBLEM_URL)) {
      ordered.push(LOGO_EMBLEM_URL);
    }
    if (!ordered.includes(PLACEHOLDER_PRODUCT_IMAGE)) {
      ordered.push(PLACEHOLDER_PRODUCT_IMAGE);
    }
    return ordered;
  }, [product.imageUrl, product.slug]);

  const candidatesKey = `${product.imageUrl ?? ''}|${product.slug ?? ''}`;
  const [imageState, setImageState] = useState<{ key: string; index: number }>({
    key: candidatesKey,
    index: 0,
  });

  const currentImageIndex =
    imageState.key === candidatesKey ? imageState.index : 0;
  const imgSrc = imageCandidates[currentImageIndex] ?? LOGO_EMBLEM_URL;

  const pricing = getProductDisplayPricing(product);
  const isSoldOut = !product.available;
  const cleanDescription = getCleanDescription(product.name, product.description);

  const handleImageError = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const nextIndex = currentImageIndex + 1;
    if (nextIndex < imageCandidates.length) {
      setImageState({ key: candidatesKey, index: nextIndex });
      return;
    }
    if (event.currentTarget.getAttribute('src') !== PLACEHOLDER_PRODUCT_IMAGE) {
      event.currentTarget.src = PLACEHOLDER_PRODUCT_IMAGE;
    }
  };

  const handleQuickAdd = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (isSoldOut) return;

    if (product.hasVariants) {
      onOpenDetail(product);
      return;
    }

    addItem({ product, quantity: 1 });
  };

  const handleDecrease = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!cartItem) return;
    updateQuantity(cartItem.key, cartItem.quantity - 1);
  };

  const handleIncrease = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!cartItem || isSoldOut) return;
    updateQuantity(
      cartItem.key,
      Math.min(cartItem.quantity + 1, VALIDATION_LIMITS.ITEM_QUANTITY_MAX),
    );
  };

  return (
    <article
      onClick={() => onOpenDetail(product)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetail(product);
        }
      }}
      className={`group flex w-[220px] sm:w-[240px] shrink-0 snap-start cursor-pointer flex-col justify-between gap-2.5 rounded-2xl border border-border-soft bg-surface-card p-2.5 transition hover:border-brand-secondary/50 hover:shadow-md ${
        isSoldOut ? 'opacity-75' : ''
      }`}
    >
      <div className="space-y-2">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-brand-accent/40">
          <img
            src={imgSrc}
            alt=""
            loading="lazy"
            decoding="async"
            onError={handleImageError}
            className="aspect-[4/3] h-full w-full rounded-lg object-cover object-center"
          />
          {isSoldOut && (
            <Badge tone="danger" className="absolute top-2 left-2 shadow-xs">
              Esgotado
            </Badge>
          )}
          {!isSoldOut && pricing.discountPercent && (
            <Badge tone="discount" className="absolute top-2 left-2 shadow-xs">
              -{pricing.discountPercent}%
            </Badge>
          )}
        </div>

        <div className="space-y-1">
          {product.servesCount && product.servesCount > 0 && (
            <Badge tone="brand">
              <Users className="h-3 w-3" aria-hidden="true" />
              Serve {product.servesCount}{' '}
              {product.servesCount === 1 ? 'pessoa' : 'pessoas'}
            </Badge>
          )}

          <h3 className="line-clamp-2 text-sm leading-snug font-bold text-ink group-hover:text-brand-primary">
            {product.name}
          </h3>

          {cleanDescription && (
            <p className="line-clamp-2 text-xs leading-tight text-ink-muted">
              {cleanDescription}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-end justify-between gap-2 pt-0.5">
        <div className="flex min-w-0 flex-col">
          {pricing.startsFrom && (
            <span className="text-[11px] leading-tight font-medium text-ink-muted">
              A partir de
            </span>
          )}
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="text-[15px] leading-none font-extrabold tracking-tight text-brand-primary tabular-nums">
              {formatPriceNumber(pricing.currentPrice)}
            </span>
            {pricing.originalPrice && (
              <span className="text-xs leading-none text-ink-muted line-through tabular-nums">
                {formatPriceNumber(pricing.originalPrice)}
              </span>
            )}
          </div>
        </div>

        {isSoldOut ? (
          <button
            type="button"
            disabled
            aria-label={`${product.name} esgotado`}
            className="flex h-8 shrink-0 cursor-not-allowed items-center justify-center rounded-lg bg-stone-200 px-2.5 text-[11px] font-bold text-stone-600"
          >
            Esgotado
          </button>
        ) : product.hasVariants ? (
          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label={`Escolher opção de ${product.name}`}
            className="flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-brand-primary px-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-brand-primary-dark active:scale-[0.98]"
          >
            Opções
          </button>
        ) : cartItem && cartItem.quantity > 0 ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-8 shrink-0 items-center rounded-lg border border-brand-primary/30 bg-brand-accent/40 text-ink"
          >
            <button
              type="button"
              onClick={handleDecrease}
              aria-label={`Remover uma unidade de ${product.name}`}
              className="flex h-8 w-7 cursor-pointer items-center justify-center rounded-l-lg text-brand-primary transition hover:bg-brand-primary/10"
            >
              <Minus className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
            </button>
            <span className="min-w-5 px-1 text-center text-xs font-extrabold tabular-nums">
              {cartItem.quantity}
            </span>
            <button
              type="button"
              onClick={handleIncrease}
              disabled={cartItem.quantity >= VALIDATION_LIMITS.ITEM_QUANTITY_MAX}
              aria-label={`Adicionar mais uma unidade de ${product.name}`}
              className="flex h-8 w-7 cursor-pointer items-center justify-center rounded-r-lg text-brand-primary transition hover:bg-brand-primary/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label={`Adicionar ${product.name} à sacola`}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-brand-primary text-white shadow-xs transition hover:bg-brand-primary-dark active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
}

export function FeaturedCarousel({
  products,
  onOpenDetail,
}: FeaturedCarouselProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(maxScrollLeft - el.scrollLeft > 2);
  }, []);

  useEffect(() => {
    updateScrollState();
    window.addEventListener('resize', updateScrollState);
    return () => {
      window.removeEventListener('resize', updateScrollState);
    };
  }, [products.length, updateScrollState]);

  const handleScroll = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(256, Math.floor(el.clientWidth * 0.7));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  if (products.length === 0) {
    return null;
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => handleScroll(-1)}
        disabled={!canScrollLeft}
        aria-label="Rolar destaques para a esquerda"
        className="hidden md:inline-flex absolute top-1/2 -left-3 z-10 h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border-soft bg-surface-card/95 text-ink shadow-md backdrop-blur-xs transition hover:border-brand-primary/40 hover:text-brand-primary disabled:cursor-default disabled:opacity-35"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>

      <div
        ref={scrollRef}
        onScroll={updateScrollState}
        className="flex items-stretch gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {products.map((product) => (
          <FeaturedCarouselCard
            key={product.id}
            product={product}
            onOpenDetail={onOpenDetail}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={() => handleScroll(1)}
        disabled={!canScrollRight}
        aria-label="Rolar destaques para a direita"
        className="hidden md:inline-flex absolute top-1/2 -right-3 z-10 h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border-soft bg-surface-card/95 text-ink shadow-md backdrop-blur-xs transition hover:border-brand-primary/40 hover:text-brand-primary disabled:cursor-default disabled:opacity-35"
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
