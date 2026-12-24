import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Flame, Sparkles, UtensilsCrossed } from 'lucide-react';
import { CartBar } from '../../components/catalog/CartBar';
import { CategoryNav } from '../../components/catalog/CategoryNav';
import { FeaturedCarousel } from '../../components/catalog/FeaturedCarousel';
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
const DAILY_SPECIAL_CATEGORY_SLUG = 'especial-do-dia';

export function HomePage() {
  const storeQuery = useStoreConfig();
  const categoriesQuery = usePublicCategories();
  const productsQuery = usePublicProducts();

  const [search, setSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const cartCount = useCartStore((state) => selectCartItemCount(state.items));

  const store = storeQuery.data ?? DEFAULT_STORE_CONFIG;
  const categories = categoriesQuery.data ?? [];
  const rawProducts = productsQuery.data ?? [];

  // Garante unicidade por id/slug caso haja documentos duplicados na origem
  const products = useMemo(() => {
    const seenIds = new Set<string>();
    const seenSlugs = new Set<string>();
    const unique: Product[] = [];
    for (const product of rawProducts) {
      const normalizedSlug = product.slug.trim().toLowerCase();
      if (seenIds.has(product.id)) continue;
      if (normalizedSlug && seenSlugs.has(normalizedSlug)) continue;
      seenIds.add(product.id);
      if (normalizedSlug) seenSlugs.add(normalizedSlug);
      unique.push(product);
    }
    return unique;
  }, [rawProducts]);

  const normalizedQuery = normalizeText(search);
  const isSearching = normalizedQuery.length > 0;

  const searchResults = useMemo(() => {
    if (!isSearching) return [];
    return products.filter(
      (product) =>
        normalizeText(product.name).includes(normalizedQuery) ||
        normalizeText(product.description).includes(normalizedQuery),
    );
  }, [isSearching, normalizedQuery, products]);

  const productsByCategory = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const product of products) {
      const list = map.get(product.categoryId) ?? [];
      list.push(product);
      map.set(product.categoryId, list);
    }
    return map;
  }, [products]);

  const activeCategoriesWithProducts = useMemo(
    () =>
      categories.filter(
        (cat) => (productsByCategory.get(cat.id)?.length ?? 0) > 0,
      ),
    [categories, productsByCategory],
  );

  const dailySpecialCategory = useMemo(
    () =>
      activeCategoriesWithProducts.find(
        (cat) => cat.slug.trim().toLowerCase() === DAILY_SPECIAL_CATEGORY_SLUG,
      ) ?? null,
    [activeCategoriesWithProducts],
  );

  // Unifica a seção "Especial do Dia" para evitar repetição entre o bloco de destaque e a categoria
  const dailySpecials = useMemo(() => {
    const seen = new Set<string>();
    const list: Product[] = [];
    const fromCategory = dailySpecialCategory
      ? (productsByCategory.get(dailySpecialCategory.id) ?? [])
      : [];

    for (const product of fromCategory) {
      if (seen.has(product.id)) continue;
      seen.add(product.id);
      list.push(product);
    }
    for (const product of products) {
      if (!product.isDailySpecial || seen.has(product.id)) continue;
      seen.add(product.id);
      list.push(product);
    }
    return list;
  }, [dailySpecialCategory, products, productsByCategory]);

  const dailySpecialIds = useMemo(
    () => new Set(dailySpecials.map((product) => product.id)),
    [dailySpecials],
  );

  // Evita repetir itens do "Especial do Dia" imediatamente abaixo no carrossel "Destaques"
  const featuredProducts = useMemo(
    () =>
      products.filter(
        (product) => product.isFeatured && !dailySpecialIds.has(product.id),
      ),
    [dailySpecialIds, products],
  );

  const topShowcaseIds = useMemo(() => {
    const ids = new Set<string>(dailySpecialIds);
    for (const product of featuredProducts) {
      ids.add(product.id);
    }
    return ids;
  }, [dailySpecialIds, featuredProducts]);

  // Evita blocos duplicados na vitrine inicial entre seções adjacentes (ex.: Especial do Dia / Destaques / Combos)
  const visibleCategorySections = useMemo(() => {
    const sections: Array<{
      category: (typeof activeCategoriesWithProducts)[number];
      products: Product[];
    }> = [];

    for (const category of activeCategoriesWithProducts) {
      if (
        dailySpecialCategory &&
        category.id === dailySpecialCategory.id
      ) {
        continue;
      }

      const allCatProducts = productsByCategory.get(category.id) ?? [];
      const nonDuplicatedProducts = allCatProducts.filter(
        (product) => !topShowcaseIds.has(product.id),
      );

      if (nonDuplicatedProducts.length > 0) {
        sections.push({
          category,
          products: nonDuplicatedProducts,
        });
      }
    }

    return sections;
  }, [
    activeCategoriesWithProducts,
    dailySpecialCategory,
    productsByCategory,
    topShowcaseIds,
  ]);

  const navCategories = useMemo(() => {
    const list: typeof activeCategoriesWithProducts = [];
    if (dailySpecialCategory && dailySpecials.length > 0) {
      list.push(dailySpecialCategory);
    }
    for (const section of visibleCategorySections) {
      list.push(section.category);
    }
    return list;
  }, [dailySpecialCategory, dailySpecials.length, visibleCategorySections]);

  const isLoading = categoriesQuery.isLoading || productsQuery.isLoading;
  const hasError = categoriesQuery.isError || productsQuery.isError;

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <StoreHeader store={store} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4">
        {!storeQuery.isLoading && !store.isOpen && (
          <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 sm:text-sm">
            <strong className="font-bold">Loja fechada no momento.</strong> Você
            pode consultar todo o cardápio normalmente; pedidos são liberados
            assim que abrirmos.
          </div>
        )}

        <SearchBar value={search} onChange={setSearch} />

        {!isSearching && navCategories.length > 0 && (
          <div className="mt-3">
            <CategoryNav categories={navCategories} />
          </div>
        )}

        {isLoading && (
          <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </div>
        )}

        {!isLoading && hasError && (
          <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
            <p className="text-sm font-bold text-red-900">
              Não foi possível carregar o cardápio agora.
            </p>
            <p className="mt-1 text-xs text-red-800">
              Verifique sua conexão ou tente atualizar a página em instantes.
            </p>
          </div>
        )}

        {!isLoading && !hasError && isSearching && (
          <section className="mt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-ink">
                Resultados para &ldquo;{search.trim()}&rdquo;
              </h2>
              <span className="text-xs font-semibold text-ink-muted tabular-nums">
                {searchResults.length}{' '}
                {searchResults.length === 1 ? 'item' : 'itens'}
              </span>
            </div>

            {searchResults.length === 0 ? (
              <div className="rounded-2xl border border-border-soft bg-surface-card p-8 text-center">
                <p className="text-sm font-semibold text-ink">
                  Nenhum item encontrado.
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Tente buscar por outro nome ou sabor.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:gap-3 md:grid-cols-2">
                {searchResults.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onOpenDetail={setSelectedProduct}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {!isLoading && !hasError && !isSearching && (
          <div className="mt-5 space-y-6 sm:mt-6 sm:space-y-7">
            {products.length === 0 && (
              <div className="rounded-2xl border border-border-soft bg-surface-card p-8 text-center">
                <UtensilsCrossed className="mx-auto h-10 w-10 text-brand-secondary" />
                <h2 className="mt-3 text-base font-bold text-ink">
                  Cardápio em preparação
                </h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Em breve os produtos da {store.name} estarão disponíveis aqui.
                </p>
              </div>
            )}

            {dailySpecials.length > 0 && (
              <section
                id={
                  dailySpecialCategory
                    ? `cat-${dailySpecialCategory.slug}`
                    : 'section-daily-special-block'
                }
                aria-labelledby="section-daily-special"
                className="scroll-mt-16 space-y-2.5 sm:space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Flame className="h-5 w-5 text-brand-primary" aria-hidden="true" />
                    <h2
                      id="section-daily-special"
                      className="text-lg font-extrabold tracking-tight text-ink"
                    >
                      {dailySpecialCategory?.name ?? 'Especial do Dia'}
                    </h2>
                  </div>
                  {dailySpecialCategory && (
                    <Link
                      to={`/c/${dailySpecialCategory.slug}`}
                      className="inline-flex items-center gap-0.5 text-xs font-bold text-brand-primary hover:underline"
                    >
                      Ver tudo
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:gap-3 md:grid-cols-2">
                  {dailySpecials.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onOpenDetail={setSelectedProduct}
                      variant="horizontal"
                      categorySlug={DAILY_SPECIAL_CATEGORY_SLUG}
                      highlighted
                      blurUpImage
                    />
                  ))}
                </div>
              </section>
            )}

            {featuredProducts.length > 0 && (
              <section aria-labelledby="section-featured" className="space-y-2.5 sm:space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-brand-secondary" aria-hidden="true" />
                  <h2
                    id="section-featured"
                    className="text-lg font-extrabold tracking-tight text-ink"
                  >
                    Destaques
                  </h2>
                </div>
                <FeaturedCarousel
                  products={featuredProducts}
                  onOpenDetail={setSelectedProduct}
                />
              </section>
            )}

            {visibleCategorySections.map(({ category, products: catProducts }) => {
              const isGridCategory = GRID_CATEGORY_SLUGS.has(
                category.slug.trim().toLowerCase(),
              );
              return (
                <section
                  key={category.id}
                  id={`cat-${category.slug}`}
                  className="scroll-mt-16 space-y-2.5 sm:space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-extrabold tracking-tight text-ink">
                      {category.name}
                    </h2>
                    <Link
                      to={`/c/${category.slug}`}
                      className="inline-flex items-center gap-0.5 text-xs font-bold text-brand-primary hover:underline"
                    >
                      Ver tudo
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>

                  <div
                    className={
                      isGridCategory
                        ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3'
                        : 'grid grid-cols-1 gap-2.5 sm:gap-3 md:grid-cols-2'
                    }
                  >
                    {catProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onOpenDetail={setSelectedProduct}
                        variant={isGridCategory ? 'grid' : 'horizontal'}
                        categorySlug={category.slug}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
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
