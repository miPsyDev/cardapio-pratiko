import { useQuery } from '@tanstack/react-query';
import { CATALOG_STALE_TIME_MS } from '../config/constants';
import {
  getPublicCategories,
  getPublicProductBySlug,
  getPublicProducts,
} from '../services/catalogService';
import { getStoreConfig } from '../services/storeService';

export const catalogQueryKeys = {
  storeConfig: ['storeConfig'] as const,
  publicCategories: ['categories', 'public'] as const,
  publicProducts: ['products', 'public'] as const,
  publicProductBySlug: (slug: string) => ['products', 'public', slug] as const,
  adminCategories: ['categories', 'admin'] as const,
  adminProducts: ['products', 'admin'] as const,
};

export function useStoreConfig() {
  return useQuery({
    queryKey: catalogQueryKeys.storeConfig,
    queryFn: getStoreConfig,
    staleTime: CATALOG_STALE_TIME_MS,
  });
}

export function usePublicCategories() {
  return useQuery({
    queryKey: catalogQueryKeys.publicCategories,
    queryFn: getPublicCategories,
    staleTime: CATALOG_STALE_TIME_MS,
  });
}

export function usePublicProducts() {
  return useQuery({
    queryKey: catalogQueryKeys.publicProducts,
    queryFn: getPublicProducts,
    staleTime: CATALOG_STALE_TIME_MS,
  });
}

export function usePublicProductBySlug(slug: string | undefined) {
  return useQuery({
    queryKey: catalogQueryKeys.publicProductBySlug(slug ?? ''),
    queryFn: () => getPublicProductBySlug(slug ?? ''),
    enabled: Boolean(slug),
    staleTime: CATALOG_STALE_TIME_MS,
  });
}
