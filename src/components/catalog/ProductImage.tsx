import { useState } from 'react';
import {
  LOGO_EMBLEM_URL,
  PLACEHOLDER_PRODUCT_IMAGE,
} from '../../config/constants';
import { getProductImageCandidates } from '../../utils/imageValidation';

/**
 * Registra URLs que falharam durante a sessão para evitar tentativas repetidas
 * em loop ao montar ou re-renderizar cards com o mesmo produto.
 */
const failedImageUrls = new Set<string>();

interface ProductImageProps {
  src?: string | null;
  slug?: string | null;
  alt: string;
  aspect?: 'square' | '4/3';
  /**
   * Quando `true` (padrão), tenta `/assets/products/${slug}.webp` se `src` não
   * for uma URL válida ou falhar no carregamento. Defina como `false` para
   * ir direto ao placeholder sem tentar o asset local por slug.
   */
  tryLocalFallback?: boolean;
  /**
   * Quando `true` (padrão), memoriza URLs que retornaram erro nesta sessão para
   * não repetir a requisição em loop entre re-renders/telas.
   */
  rememberFailures?: boolean;
  className?: string;
}

export function ProductImage({
  src,
  slug,
  alt,
  aspect = 'square',
  tryLocalFallback = true,
  rememberFailures = true,
  className = '',
}: ProductImageProps) {
  const candidatesKey = `${src ?? ''}|${slug ?? ''}|${tryLocalFallback ? '1' : '0'}`;
  const [attemptState, setAttemptState] = useState<{
    key: string;
    attempted: string[];
  }>({ key: candidatesKey, attempted: [] });

  const localAttempted =
    attemptState.key === candidatesKey ? attemptState.attempted : [];

  const skipUrls = new Set<string>(localAttempted);
  if (rememberFailures) {
    for (const url of failedImageUrls) {
      skipUrls.add(url);
    }
  }

  const baseCandidates = getProductImageCandidates(src, {
    slug,
    tryLocalFallback,
    skipUrls,
  });

  const candidates: string[] = [];
  for (const url of baseCandidates) {
    if (url === PLACEHOLDER_PRODUCT_IMAGE) {
      if (!skipUrls.has(LOGO_EMBLEM_URL) && !candidates.includes(LOGO_EMBLEM_URL)) {
        candidates.push(LOGO_EMBLEM_URL);
      }
    }
    if (!candidates.includes(url)) {
      candidates.push(url);
    }
  }

  const imgSrc = candidates[0] ?? LOGO_EMBLEM_URL;
  const isPlaceholder =
    imgSrc === PLACEHOLDER_PRODUCT_IMAGE || imgSrc === LOGO_EMBLEM_URL;
  const aspectClass = aspect === '4/3' ? 'aspect-[4/3]' : 'aspect-square';

  const handleError = () => {
    if (imgSrc === PLACEHOLDER_PRODUCT_IMAGE) {
      return;
    }

    if (rememberFailures) {
      failedImageUrls.add(imgSrc);
    }

    setAttemptState((prev) => {
      const prevAttempted = prev.key === candidatesKey ? prev.attempted : [];
      if (prevAttempted.includes(imgSrc)) {
        return prev;
      }
      return {
        key: candidatesKey,
        attempted: [...prevAttempted, imgSrc],
      };
    });
  };

  return (
    <div
      className={`relative overflow-hidden ${
        isPlaceholder ? 'bg-brand-accent' : 'bg-brand-accent/40'
      } ${aspectClass} ${className}`}
    >
      <img
        src={imgSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={handleError}
        className="block h-full w-full object-cover object-center"
      />
    </div>
  );
}
