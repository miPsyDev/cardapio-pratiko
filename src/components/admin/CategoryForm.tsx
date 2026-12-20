import { useEffect, useState } from 'react';
import { categoryFormSchema } from '../../schemas/adminSchemas';
import type { Category, CategoryInput } from '../../types/catalog';
import { slugify } from '../../utils/slugify';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface CategoryFormProps {
  open: boolean;
  initialData?: Category | null;
  defaultOrder: number;
  onClose: () => void;
  onSubmit: (data: CategoryInput) => Promise<void>;
}

export function CategoryForm({
  open,
  initialData,
  defaultOrder,
  onClose,
  onSubmit,
}: CategoryFormProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [order, setOrder] = useState(0);
  const [active, setActive] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialData) {
      setName(initialData.name);
      setSlug(initialData.slug);
      setSlugEdited(true);
      setOrder(initialData.order);
      setActive(initialData.active);
    } else {
      setName('');
      setSlug('');
      setSlugEdited(false);
      setOrder(defaultOrder);
      setActive(true);
    }
    setErrors({});
  }, [open, initialData, defaultOrder]);

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugEdited) {
      setSlug(slugify(value));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const parsed = categoryFormSchema.safeParse({
      name,
      slug,
      order: Number(order),
      active,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      await onSubmit(parsed.data);
      onClose();
    } catch {
      setErrors({ form: 'Não foi possível salvar a categoria.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialData ? 'Editar categoria' : 'Nova categoria'}
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-5" noValidate>
        <div>
          <label
            htmlFor="cat-name"
            className="mb-1 block text-xs font-semibold text-ink"
          >
            Nome *
          </label>
          <input
            id="cat-name"
            type="text"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="Ex.: Salgados Assados"
            className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm focus:border-brand-primary focus:outline-none"
          />
          {errors.name && (
            <p className="mt-1 text-xs text-red-700">{errors.name}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="cat-slug"
            className="mb-1 block text-xs font-semibold text-ink"
          >
            Slug (URL) *
          </label>
          <input
            id="cat-slug"
            type="text"
            value={slug}
            onChange={(e) => {
              setSlugEdited(true);
              setSlug(e.target.value);
            }}
            placeholder="salgados-assados"
            className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm focus:border-brand-primary focus:outline-none"
          />
          {errors.slug && (
            <p className="mt-1 text-xs text-red-700">{errors.slug}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="cat-order"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Ordem de exibição
            </label>
            <input
              id="cat-order"
              type="number"
              min={0}
              value={order}
              onChange={(e) => setOrder(Number(e.target.value))}
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm focus:border-brand-primary focus:outline-none"
            />
            {errors.order && (
              <p className="mt-1 text-xs text-red-700">{errors.order}</p>
            )}
          </div>

          <div className="flex items-end pb-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="h-4 w-4 accent-brand-primary"
              />
              Ativa no cardápio
            </label>
          </div>
        </div>

        {errors.form && (
          <p className="text-xs font-semibold text-red-700">{errors.form}</p>
        )}

        <div className="flex justify-end gap-2 border-t border-border-soft pt-3">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            Salvar categoria
          </Button>
        </div>
      </form>
    </Modal>
  );
}
