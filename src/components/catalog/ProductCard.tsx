import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus, Users } from 'lucide-react';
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

const GRID_CATEGORY_SLUGS = new Set(['bebidas', 'variedades']);
const loadedBlurUpUrls = new Set<string>();

export type ProductCardVariant = 'horizontal' | 'grid';

interface ProductCardProps {
  product: Product;
  onOpenDetail: (product: Product) => void;
  highlighted?: boolean;
  variant?: ProductCardVariant;
  categorySlug?: string;
  /** Ativa efeito blur-up progressivo com fundo LQIP suave apenas na foto (ex.: Especial do Dia). */
  blurUpImage?: boolean;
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

export function ProductCard({
  product,
  onOpenDetail,
  highlighted = false,
  variant,
  categorySlug,
  blurUpImage = false,
}: ProductCardProps) {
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

  const resolvedVariant: ProductCardVariant =
    variant ??
    (categorySlug && GRID_CATEGORY_SLUGS.has(categorySlug.trim().toLowerCase())
      ? 'grid'
      : 'horizontal');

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

  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(() =>
    blurUpImage && loadedBlurUpUrls.has(imgSrc) ? imgSrc : null,
  );
  const isImageLoaded =
    !blurUpImage || loadedSrc === imgSrc || loadedBlurUpUrls.has(imgSrc);

  useLayoutEffect(() => {
    if (!blurUpImage) return;
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      loadedBlurUpUrls.add(imgSrc);
      setLoadedSrc(imgSrc);
    }
  }, [blurUpImage, imgSrc]);

  const customPlaceholderColor = blurUpImage
    ? (product.placeholderColor?.trim() || product.bgColor?.trim() || undefined)
    : undefined;
  const blurUpContainerStyle = customPlaceholderColor
    ? { backgroundColor: customPlaceholderColor }
    : undefined;
  const blurUpContainerBgClass = blurUpImage
    ? customPlaceholderColor
      ? ''
      : 'bg-gradient-to-br from-[#FDF3D7] via-[#F6DFC2] to-[#E7BC9E]'
    : 'bg-brand-accent/40';
  const blurUpImgClass = blurUpImage
    ? `motion-safe:transition-all motion-safe:duration-700 motion-safe:ease-out motion-reduce:transition-none ${
        isImageLoaded
          ? 'motion-safe:opacity-100 motion-safe:blur-0 motion-safe:scale-100'
          : 'motion-safe:opacity-0 motion-safe:blur-[8px] motion-safe:scale-[1.03]'
      } motion-reduce:opacity-100 motion-reduce:blur-0 motion-reduce:scale-100`
    : '';

  const pricing = getProductDisplayPricing(product);
  const isSoldOut = !product.available;
  const cleanDescription = getCleanDescription(product.name, product.description);
  const hasBadges =
    isSoldOut ||
    (!isSoldOut && Boolean(pricing.discountPercent)) ||
    Boolean(product.servesCount && product.servesCount > 0);

  const handleImageLoad = () => {
    if (!blurUpImage) return;
    loadedBlurUpUrls.add(imgSrc);
    setLoadedSrc(imgSrc);
  };

  const handleImageError = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const nextIndex = currentImageIndex + 1;
    if (nextIndex < imageCandidates.length) {
      setImageState({ key: candidatesKey, index: nextIndex });
      return;
    }
    if (event.currentTarget.getAttribute('src') !== PLACEHOLDER_PRODUCT_IMAGE) {
      event.currentTarget.src = PLACEHOLDER_PRODUCT_IMAGE;
    }
    if (blurUpImage) {
      setLoadedSrc(imgSrc);
    }
  };

  const handleQuickAdd = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (isSoldOut) return;

    // Regra obrigatória (Seção 5.1): produtos com variações exigem abertura do modal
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

  const actionSlot = isSoldOut ? (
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
  );

  if (resolvedVariant === 'grid') {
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
        className={`group flex h-full cursor-pointer flex-col justify-between gap-2 rounded-2xl border p-2.5 transition hover:shadow-md ${
          highlighted
            ? 'border-brand-secondary/60 bg-gradient-to-br from-brand-accent/45 to-surface-card'
            : 'border-border-soft bg-surface-card hover:border-brand-secondary/50'
        } ${isSoldOut ? 'opacity-75' : ''}`}
      >
        <div className="space-y-2">
          <div
            style={blurUpContainerStyle}
            className={`relative aspect-square w-full overflow-hidden rounded-xl ${blurUpContainerBgClass}`}
          >
            <img
              ref={imgRef}
              src={imgSrc}
              alt=""
              loading="lazy"
              decoding="async"
              onLoad={blurUpImage ? handleImageLoad : undefined}
              onError={handleImageError}
              className={`aspect-square h-full w-full object-cover object-center ${blurUpImgClass}`}
            />
            {isSoldOut && (
              <Badge tone="danger" className="absolute top-1.5 left-1.5 shadow-xs">
                Esgotado
              </Badge>
            )}
            {!isSoldOut && pricing.discountPercent && (
              <Badge tone="discount" className="absolute top-1.5 left-1.5 shadow-xs">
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

            <h3 className="line-clamp-2 text-[13px] leading-snug font-bold text-ink group-hover:text-brand-primary sm:text-sm">
              {product.name}
            </h3>

            {cleanDescription && (
              <p className="line-clamp-2 text-[11px] leading-tight text-ink-muted sm:text-xs">
                {cleanDescription}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-end justify-between gap-1.5 pt-0.5">
          <div className="flex min-w-0 flex-col">
            {pricing.startsFrom && (
              <span className="text-[10px] leading-tight font-medium text-ink-muted">
                A partir de
              </span>
            )}
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className="text-sm leading-none font-extrabold tracking-tight text-brand-primary tabular-nums sm:text-[15px]">
                {formatPriceNumber(pricing.currentPrice)}
              </span>
              {pricing.originalPrice && (
                <span className="text-[11px] leading-none text-ink-muted line-through tabular-nums">
                  {formatPriceNumber(pricing.originalPrice)}
                </span>
              )}
            </div>
          </div>

          {actionSlot}
        </div>
      </article>
    );
  }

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
      className={`group flex h-full cursor-pointer items-stretch gap-2.5 rounded-2xl border p-2.5 transition hover:shadow-md sm:gap-3 sm:p-3 ${
        highlighted
          ? 'border-brand-secondary/60 bg-gradient-to-br from-brand-accent/45 to-surface-card'
          : 'border-border-soft bg-surface-card hover:border-brand-secondary/50'
      } ${isSoldOut ? 'opacity-75' : ''}`}
    >
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div className="space-y-0.5">
          {hasBadges && (
            <div className="mb-1 flex flex-wrap items-center gap-1">
              {isSoldOut && <Badge tone="danger">Esgotado</Badge>}
              {!isSoldOut && pricing.discountPercent && (
                <Badge tone="discount">-{pricing.discountPercent}%</Badge>
              )}
              {product.servesCount && product.servesCount > 0 && (
                <Badge tone="brand">
                  <Users className="h-3 w-3" aria-hidden="true" />
                  Serve {product.servesCount}{' '}
                  {product.servesCount === 1 ? 'pessoa' : 'pessoas'}
                </Badge>
              )}
            </div>
          )}

          <h3 className="line-clamp-2 text-[14px] leading-snug font-bold text-ink group-hover:text-brand-primary sm:text-[15px]">
            {product.name}
          </h3>

          {cleanDescription && (
            <p className="line-clamp-2 text-xs leading-tight text-ink-muted">
              {cleanDescription}
            </p>
          )}
        </div>

        <div className="flex items-end justify-between gap-2 pt-0.5">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
            {pricing.startsFrom && (
              <span className="text-[11px] font-medium text-ink-muted">
                A partir de
              </span>
            )}
            <span className="text-[15px] leading-none font-extrabold tracking-tight text-brand-primary tabular-nums sm:text-base">
              {formatPriceNumber(pricing.currentPrice)}
            </span>
            {pricing.originalPrice && (
              <span className="text-xs leading-none text-ink-muted line-through tabular-nums">
                {formatPriceNumber(pricing.originalPrice)}
              </span>
            )}
          </div>

          {actionSlot}
        </div>
      </div>

      <div
        style={blurUpContainerStyle}
        className={`relative aspect-square w-24 h-24 sm:w-28 sm:h-28 shrink-0 self-center overflow-hidden rounded-xl ${blurUpContainerBgClass}`}
      >
        <img
          ref={imgRef}
          src={imgSrc}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={blurUpImage ? handleImageLoad : undefined}
          onError={handleImageError}
          className={`block h-full w-full object-cover object-center ${blurUpImgClass}`}
        />
      </div>
    </article>
  );
}
