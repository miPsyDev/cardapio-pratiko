import {
  ALLOWED_IMAGE_EXTENSIONS,
  LOGO_EMBLEM_URL,
  LOGO_HORIZONTAL_URL,
  PLACEHOLDER_PRODUCT_IMAGE,
  PRODUCT_ASSETS_BASE_PATH,
} from '../config/constants';
import { slugify } from './slugify';

export interface ResolveProductImageOptions {
  /** Slug do produto usado para fallback local `/assets/products/${slug}.webp`. */
  slug?: string | null;
  /**
   * Quando `true` (padrão), tenta `/assets/products/${slug}.webp` se `imageUrl`
   * não for informado/válido ou falhar ao carregar. Defina como `false` para
   * pular o fallback local e evitar tentativas repetidas.
   */
  tryLocalFallback?: boolean;
  /** Conjunto opcional de URLs já falhas para não repetir tentativa em loop. */
  skipUrls?: ReadonlySet<string>;
}

/**
 * Caminhos de placeholder/logo institucional que não representam foto real do produto.
 * Se ainda existirem gravados em `imageUrl` no Firestore, devem ceder prioridade para
 * `/assets/products/${slug}.webp` antes de cair no placeholder final.
 */
const GENERIC_PLACEHOLDER_PATHS = new Set<string>([
  PLACEHOLDER_PRODUCT_IMAGE.toLowerCase(),
  LOGO_EMBLEM_URL.toLowerCase(),
  LOGO_HORIZONTAL_URL.toLowerCase(),
  '/assets/logo-kitandellas.png',
]);

function hasAllowedExtension(pathname: string, allowSvg: boolean): boolean {
  const lowerPath = pathname.toLowerCase();
  if (allowSvg && lowerPath.endsWith('.svg')) {
    return true;
  }
  return ALLOWED_IMAGE_EXTENSIONS.some((ext) => lowerPath.endsWith(ext));
}

export function isValidHttpsImageUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return false;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return false;
    }
    return hasAllowedExtension(parsed.pathname, false);
  } catch {
    return false;
  }
}

export function isValidLocalAssetImageUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('/assets/') || trimmed.includes('..')) {
    return false;
  }
  return hasAllowedExtension(trimmed, true);
}

export function isValidProductImageUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return true;
  }

  if (trimmed.startsWith('/assets/')) {
    return isValidLocalAssetImageUrl(trimmed);
  }

  return isValidHttpsImageUrl(trimmed);
}

export function getLocalProductImagePath(slug?: string | null): string | null {
  if (!slug) {
    return null;
  }
  const normalizedSlug = slugify(slug);
  if (!normalizedSlug) {
    return null;
  }
  return `${PRODUCT_ASSETS_BASE_PATH}/${normalizedSlug}.webp`;
}

/**
 * Retorna a cadeia ordenada de URLs candidatas para renderização de um produto:
 * 1. `imageUrl` (`https://...` ou `/assets/...` real, ignorando placeholders antigos) se válido;
 * 2. `/assets/products/${slug}.webp` (quando `tryLocalFallback !== false` e não estiver em `skipUrls`);
 * 3. `/assets/placeholder-produto.svg` como fallback final garantido.
 */
export function getProductImageCandidates(
  rawUrl?: string | null,
  options: ResolveProductImageOptions = {},
): string[] {
  const { slug, tryLocalFallback = true, skipUrls } = options;
  const candidates: string[] = [];

  const pushUnique = (url: string) => {
    if (!url || candidates.includes(url)) {
      return;
    }
    if (url !== PLACEHOLDER_PRODUCT_IMAGE && skipUrls?.has(url)) {
      return;
    }
    candidates.push(url);
  };

  const trimmed = rawUrl?.trim() ?? '';
  if (trimmed) {
    const normalizedLocalCandidate = trimmed.startsWith('assets/')
      ? `/${trimmed}`
      : trimmed;

    if (isValidHttpsImageUrl(trimmed)) {
      pushUnique(trimmed);
    } else if (
      isValidLocalAssetImageUrl(normalizedLocalCandidate) &&
      !GENERIC_PLACEHOLDER_PATHS.has(normalizedLocalCandidate.toLowerCase())
    ) {
      pushUnique(normalizedLocalCandidate);
      // Proteção contra case-sensitivity em Linux/Firebase Hosting
      const lowerLocal = normalizedLocalCandidate.toLowerCase();
      if (lowerLocal !== normalizedLocalCandidate) {
        pushUnique(lowerLocal);
      }
    }
  }

  if (tryLocalFallback) {
    const localSlugPath = getLocalProductImagePath(slug);
    if (localSlugPath) {
      pushUnique(localSlugPath);
    }
  }

  pushUnique(PLACEHOLDER_PRODUCT_IMAGE);
  return candidates;
}

export function resolveProductImageUrl(
  rawUrl?: string | null,
  options: ResolveProductImageOptions = {},
): string {
  return getProductImageCandidates(rawUrl, options)[0] ?? PLACEHOLDER_PRODUCT_IMAGE;
}
