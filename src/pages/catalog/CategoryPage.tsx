import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { CartBar } from '../../components/catalog/CartBar';
import { ProductCard } from '../../components/catalog/ProductCard';
import { ProductDetailModal } from '../../components/catalog/ProductDetailModal';
import { SearchBar } from '../../components/catalog/SearchBar';
import { StoreFooter } from '../../components/catalog/StoreFooter';
import { StoreHeader } from '../../components/catalog/StoreHeader';
import { ProductCardSkeleton } from '../../components/ui/Skeleton';
import {
  usePublicCategories,
  usePublicProducts,
  useStoreConfig,
} from '../../hooks/useCatalogData';
import { DEFAULT_STORE_CONFIG } from '../../services/storeService';
import { selectCartItemCount, useCartStore } from '../../stores/useCartStore';
import type { Product } from '../../types/catalog';
import { normalizeText } from '../../utils/normalize';

const GRID_CATEGORY_SLUGS = new Set(['bebidas', 'variedades']);

export function CategoryPage() {
  const { categorySlug } = useParams<{ categorySlug: string }>();
  const storeQuery = useStoreConfig();
  const categoriesQuery = usePublicCategories();
  const productsQuery = usePublicProducts();

  const [search, setSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const cartCount = useCartStore((state) => selectCartItemCount(state.items));

  const store = storeQuery.data ?? DEFAULT_STORE_CONFIG;
  const categories = categoriesQuery.data ?? [];
  const products = productsQuery.data ?? [];

  const category = useMemo(
    () => categories.find((cat) => cat.slug === categorySlug) ?? null,
    [categories, categorySlug],
  );

  const filteredProducts = useMemo(() => {
    if (!category) return [];
    const normalized = normalizeText(search);
    return products.filter((product) => {
      if (product.categoryId !== category.id) return false;
      if (!normalized) return true;
      return (
        normalizeText(product.name).includes(normalized) ||
        normalizeText(product.description).includes(normalized)
      );
    });
  }, [category, products, search]);

  const isLoading = categoriesQuery.isLoading || productsQuery.isLoading;

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <StoreHeader store={store} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao cardápio
        </Link>

        {isLoading ? (
          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : !category ? (
          <div className="mt-6 rounded-2xl border border-border-soft bg-surface-card p-8 text-center">
            <h2 className="text-base font-bold text-ink">
              Categoria não encontrada
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Esta categoria pode ter sido removida ou desativada.
            </p>
            <Link
              to="/"
              className="mt-4 inline-flex rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white"
            >
              Ver cardápio completo
            </Link>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h1 className="text-xl font-extrabold text-ink">
                {category.name}
              </h1>
              <span className="text-xs font-semibold text-ink-muted">
                {filteredProducts.length}{' '}
                {filteredProducts.length === 1 ? 'item' : 'itens'}
              </span>
            </div>

            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder={`Buscar em ${category.name}`}
            />

            {filteredProducts.length === 0 ? (
              <div className="rounded-2xl border border-border-soft bg-surface-card p-8 text-center">
                <p className="text-sm font-semibold text-ink">
                  Nenhum produto encontrado nesta categoria.
                </p>
              </div>
            ) : (
              <div
                className={
                  GRID_CATEGORY_SLUGS.has(category.slug.trim().toLowerCase())
                    ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3'
                    : 'grid grid-cols-1 gap-2.5 sm:gap-3 md:grid-cols-2'
                }
              >
                {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onOpenDetail={setSelectedProduct}
                      variant={
                        GRID_CATEGORY_SLUGS.has(category.slug.trim().toLowerCase())
                          ? 'grid'
                          : 'horizontal'
                      }
                      categorySlug={category.slug}
                      blurUpImage={
                        category.slug.trim().toLowerCase() === 'especial-do-dia'
                      }
                    />
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <StoreFooter store={store} hasCartBar={cartCount > 0} />
      <CartBar />

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </div>
  );
}
