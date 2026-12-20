import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { ProductForm } from '../../components/admin/ProductForm';
import { ProductImage } from '../../components/catalog/ProductImage';
import { SearchBar } from '../../components/catalog/SearchBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { catalogQueryKeys } from '../../hooks/useCatalogData';
import {
  createProduct,
  deleteProduct,
  getAllCategories,
  getAllProducts,
  toggleProductAvailable,
  updateProduct,
} from '../../services/catalogService';
import type { Product, ProductInput } from '../../types/catalog';
import { formatCentsToBRL, getProductDisplayPricing } from '../../utils/currency';
import { normalizeText } from '../../utils/normalize';

export default function ProductsPage() {
  const queryClient = useQueryClient();

  const categoriesQuery = useQuery({
    queryKey: catalogQueryKeys.adminCategories,
    queryFn: getAllCategories,
  });

  const productsQuery = useQuery({
    queryKey: catalogQueryKeys.adminProducts,
    queryFn: getAllProducts,
  });

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const categories = categoriesQuery.data ?? [];
  const products = productsQuery.data ?? [];

  const categoryMap = useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat.name])),
    [categories],
  );

  const filteredProducts = useMemo(() => {
    const query = normalizeText(search);
    return products.filter((prod) => {
      if (categoryFilter && prod.categoryId !== categoryFilter) return false;
      if (!query) return true;
      return (
        normalizeText(prod.name).includes(query) ||
        normalizeText(prod.description).includes(query)
      );
    });
  }, [products, search, categoryFilter]);

  const invalidateProducts = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: catalogQueryKeys.adminProducts }),
      queryClient.invalidateQueries({ queryKey: catalogQueryKeys.publicProducts }),
    ]);
  };

  const handleSave = async (data: ProductInput) => {
    if (editing) {
      await updateProduct(editing.id, data);
    } else {
      await createProduct(data);
    }
    await invalidateProducts();
  };

  const handleToggleAvailable = async (product: Product) => {
    setBusyId(product.id);
    try {
      await toggleProductAvailable(product.id, !product.available);
      await invalidateProducts();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (product: Product) => {
    const confirmed = window.confirm(
      `Excluir o produto "${product.name}"? Esta ação não pode ser desfeita.`,
    );
    if (!confirmed) return;

    setBusyId(product.id);
    try {
      await deleteProduct(product.id);
      await invalidateProducts();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminLayout
      title="Produtos"
      action={
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Novo produto
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Buscar produto por nome..."
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filtrar por categoria"
            className="h-11 rounded-xl border border-border-soft bg-surface-card px-3 text-sm text-ink focus:border-brand-primary focus:outline-none"
          >
            <option value="">Todas as categorias</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {productsQuery.isLoading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="h-20 animate-pulse rounded-2xl bg-stone-200/80"
              />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-3xl border border-border-soft bg-surface-card p-8 text-center text-sm text-ink-muted">
            Nenhum produto encontrado.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredProducts.map((product) => {
              const pricing = getProductDisplayPricing(product);
              const isBusy = busyId === product.id;

              return (
                <div
                  key={product.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border-soft bg-surface-card p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <ProductImage
                      src={product.imageUrl}
                      slug={product.slug}
                      alt={product.name}
                      className="h-14 w-14 shrink-0 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h2 className="truncate text-sm font-bold text-ink">
                          {product.name}
                        </h2>
                        {!product.active && <Badge tone="neutral">Oculto</Badge>}
                        {product.isDailySpecial && (
                          <Badge tone="brand">Especial do Dia</Badge>
                        )}
                        {product.isFeatured && (
                          <Badge tone="warning">Destaque</Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {categoryMap.get(product.categoryId) ?? 'Sem categoria'} •{' '}
                        <strong className="text-ink">
                          {pricing.startsFrom ? 'A partir de ' : ''}
                          {formatCentsToBRL(pricing.currentPrice)}
                        </strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleAvailable(product)}
                      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                        product.available
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-red-100 text-red-800 hover:bg-red-200'
                      }`}
                    >
                      {product.available ? 'Disponível' : 'Esgotado'}
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(product);
                          setFormOpen(true);
                        }}
                        aria-label={`Editar ${product.name}`}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border-soft text-ink-muted hover:bg-brand-accent/40 hover:text-ink"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(product)}
                        aria-label={`Excluir ${product.name}`}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border-soft text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ProductForm
        open={formOpen}
        categories={categories}
        initialData={editing}
        defaultOrder={products.length}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSave}
      />
    </AdminLayout>
  );
}
