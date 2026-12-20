import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { CategoryForm } from '../../components/admin/CategoryForm';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { catalogQueryKeys } from '../../hooks/useCatalogData';
import {
  createCategory,
  deleteCategory,
  getAllCategories,
  updateCategory,
} from '../../services/catalogService';
import type { Category, CategoryInput } from '../../types/catalog';

export default function CategoriesPage() {
  const queryClient = useQueryClient();

  const categoriesQuery = useQuery({
    queryKey: catalogQueryKeys.adminCategories,
    queryFn: getAllCategories,
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const categories = categoriesQuery.data ?? [];

  const invalidateCategories = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: catalogQueryKeys.adminCategories,
      }),
      queryClient.invalidateQueries({
        queryKey: catalogQueryKeys.publicCategories,
      }),
    ]);
  };

  const handleSave = async (data: CategoryInput) => {
    if (editing) {
      await updateCategory(editing.id, data);
    } else {
      await createCategory(data);
    }
    await invalidateCategories();
  };

  const handleToggleActive = async (category: Category) => {
    setBusyId(category.id);
    try {
      await updateCategory(category.id, { active: !category.active });
      await invalidateCategories();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (category: Category) => {
    const confirmed = window.confirm(
      `Excluir a categoria "${category.name}"? Produtos vinculados ficarão sem categoria.`,
    );
    if (!confirmed) return;

    setBusyId(category.id);
    try {
      await deleteCategory(category.id);
      await invalidateCategories();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminLayout
      title="Categorias"
      action={
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Nova categoria
        </Button>
      }
    >
      {categoriesQuery.isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-16 animate-pulse rounded-2xl bg-stone-200/80"
            />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="rounded-3xl border border-border-soft bg-surface-card p-8 text-center text-sm text-ink-muted">
          Nenhuma categoria cadastrada ainda.
        </div>
      ) : (
        <div className="space-y-2.5">
          {categories.map((category) => {
            const isBusy = busyId === category.id;
            return (
              <div
                key={category.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-soft bg-surface-card p-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-brand-accent px-1.5 text-xs font-extrabold text-brand-primary-dark">
                      {category.order}
                    </span>
                    <h2 className="truncate text-sm font-bold text-ink">
                      {category.name}
                    </h2>
                    <Badge tone={category.active ? 'success' : 'neutral'}>
                      {category.active ? 'Ativa' : 'Inativa'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    /c/{category.slug}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => handleToggleActive(category)}
                  >
                    {category.active ? 'Desativar' : 'Ativar'}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(category);
                      setFormOpen(true);
                    }}
                    aria-label={`Editar ${category.name}`}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border-soft text-ink-muted hover:bg-brand-accent/40 hover:text-ink"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDelete(category)}
                    aria-label={`Excluir ${category.name}`}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border-soft text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CategoryForm
        open={formOpen}
        initialData={editing}
        defaultOrder={categories.length}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSave}
      />
    </AdminLayout>
  );
}
