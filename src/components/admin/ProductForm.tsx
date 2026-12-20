import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { productFormSchema } from '../../schemas/adminSchemas';
import type {
  Category,
  Product,
  ProductInput,
  ProductVariant,
} from '../../types/catalog';
import { parseBRLToCents } from '../../utils/currency';
import { slugify } from '../../utils/slugify';
import { ProductImage } from '../catalog/ProductImage';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface ProductFormProps {
  open: boolean;
  categories: Category[];
  initialData?: Product | null;
  defaultOrder: number;
  onClose: () => void;
  onSubmit: (data: ProductInput) => Promise<void>;
}

interface VariantDraft {
  id: string;
  name: string;
  priceText: string;
  promoText: string;
  available: boolean;
}

function centsToInputText(cents?: number | null): string {
  if (typeof cents !== 'number' || cents <= 0) return '';
  return (cents / 100).toFixed(2).replace('.', ',');
}

export function ProductForm({
  open,
  categories,
  initialData,
  defaultOrder,
  onClose,
  onSubmit,
}: ProductFormProps) {
  const [categoryId, setCategoryId] = useState('');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [priceText, setPriceText] = useState('');
  const [promoText, setPromoText] = useState('');
  const [hasVariants, setHasVariants] = useState(false);
  const [variantLabel, setVariantLabel] = useState('Escolha o tamanho');
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  const [servesCountText, setServesCountText] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isDailySpecial, setIsDailySpecial] = useState(false);
  const [available, setAvailable] = useState(true);
  const [active, setActive] = useState(true);
  const [order, setOrder] = useState(0);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialData) {
      setCategoryId(initialData.categoryId);
      setName(initialData.name);
      setSlug(initialData.slug);
      setSlugEdited(true);
      setDescription(initialData.description);
      setImageUrl(initialData.imageUrl);
      setPriceText(centsToInputText(initialData.price));
      setPromoText(centsToInputText(initialData.promotionalPrice));
      setHasVariants(initialData.hasVariants);
      setVariantLabel(initialData.variantLabel ?? 'Escolha o tamanho');
      setVariants(
        (initialData.variants ?? []).map((v) => ({
          id: v.id,
          name: v.name,
          priceText: centsToInputText(v.price),
          promoText: centsToInputText(v.promotionalPrice),
          available: v.available,
        })),
      );
      setServesCountText(
        initialData.servesCount ? String(initialData.servesCount) : '',
      );
      setIsFeatured(initialData.isFeatured);
      setIsDailySpecial(initialData.isDailySpecial);
      setAvailable(initialData.available);
      setActive(initialData.active);
      setOrder(initialData.order);
    } else {
      setCategoryId(categories[0]?.id ?? '');
      setName('');
      setSlug('');
      setSlugEdited(false);
      setDescription('');
      setImageUrl('');
      setPriceText('');
      setPromoText('');
      setHasVariants(false);
      setVariantLabel('Escolha o tamanho');
      setVariants([]);
      setServesCountText('');
      setIsFeatured(false);
      setIsDailySpecial(false);
      setAvailable(true);
      setActive(true);
      setOrder(defaultOrder);
    }
    setErrors({});
  }, [open, initialData, categories, defaultOrder]);

  const handleAddVariant = () => {
    setVariants((prev) => [
      ...prev,
      {
        id: `var-${Date.now()}-${prev.length + 1}`,
        name: '',
        priceText: '',
        promoText: '',
        available: true,
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const parsedVariants: ProductVariant[] = hasVariants
      ? variants.map((v) => ({
          id: v.id,
          name: v.name.trim(),
          price: parseBRLToCents(v.priceText) ?? 0,
          promotionalPrice: v.promoText.trim()
            ? parseBRLToCents(v.promoText)
            : null,
          available: v.available,
        }))
      : [];

    const basePriceCents =
      parseBRLToCents(priceText) ??
      (hasVariants && parsedVariants[0] ? parsedVariants[0].price : 0);

    const promoCents = promoText.trim() ? parseBRLToCents(promoText) : null;
    const servesCount = servesCountText.trim()
      ? Number.parseInt(servesCountText, 10)
      : null;

    const candidate = {
      categoryId,
      name,
      slug,
      description,
      imageUrl,
      price: basePriceCents,
      promotionalPrice: promoCents,
      hasVariants,
      variantLabel: hasVariants ? variantLabel : '',
      variants: hasVariants ? parsedVariants : [],
      servesCount: Number.isFinite(servesCount) ? servesCount : null,
      isFeatured,
      isDailySpecial,
      available,
      active,
      order: Number(order),
    };

    const validated = productFormSchema.safeParse(candidate);
    if (!validated.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of validated.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      await onSubmit(validated.data);
      onClose();
    } catch {
      setErrors({ form: 'Não foi possível salvar o produto.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialData ? 'Editar produto' : 'Novo produto'}
      maxWidthClass="sm:max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-5" noValidate>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="prod-category"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Categoria *
            </label>
            <select
              id="prod-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm focus:border-brand-primary focus:outline-none"
            >
              <option value="">Selecione...</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            {errors.categoryId && (
              <p className="mt-1 text-xs text-red-700">{errors.categoryId}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="prod-order"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Ordem
            </label>
            <input
              id="prod-order"
              type="number"
              min={0}
              value={order}
              onChange={(e) => setOrder(Number(e.target.value))}
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm focus:border-brand-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="prod-name"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Nome do produto *
            </label>
            <input
              id="prod-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugEdited) setSlug(slugify(e.target.value));
              }}
              placeholder="Ex.: Creme de Maracujá"
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm focus:border-brand-primary focus:outline-none"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-red-700">{errors.name}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="prod-slug"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Slug (URL) *
            </label>
            <input
              id="prod-slug"
              type="text"
              value={slug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(e.target.value);
              }}
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm focus:border-brand-primary focus:outline-none"
            />
            {errors.slug && (
              <p className="mt-1 text-xs text-red-700">{errors.slug}</p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="prod-desc"
            className="mb-1 block text-xs font-semibold text-ink"
          >
            Descrição
          </label>
          <textarea
            id="prod-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ingredientes, sabor ou detalhes importantes..."
            className="w-full rounded-xl border border-border-soft bg-surface px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
          />
          {errors.description && (
            <p className="mt-1 text-xs text-red-700">{errors.description}</p>
          )}
        </div>

        <div className="flex items-start gap-3">
          <div className="flex-1">
            <label
              htmlFor="prod-image"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              URL da imagem (`https://...` ou `/assets/products/...`)
            </label>
            <input
              id="prod-image"
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="/assets/products/empadao.webp"
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm focus:border-brand-primary focus:outline-none"
            />
            {errors.imageUrl && (
              <p className="mt-1 text-xs text-red-700">{errors.imageUrl}</p>
            )}
          </div>
          <ProductImage
            src={imageUrl}
            slug={slug.trim().length >= 2 ? slug : undefined}
            rememberFailures={false}
            alt="Prévia"
            className="mt-5 h-14 w-14 shrink-0 rounded-xl border border-border-soft"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="prod-price"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Preço (R$) *
            </label>
            <input
              id="prod-price"
              type="text"
              inputMode="decimal"
              value={priceText}
              onChange={(e) => setPriceText(e.target.value)}
              placeholder="9,90"
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm focus:border-brand-primary focus:outline-none"
            />
            {errors.price && (
              <p className="mt-1 text-xs text-red-700">{errors.price}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="prod-promo"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Preço promocional (R$)
            </label>
            <input
              id="prod-promo"
              type="text"
              inputMode="decimal"
              value={promoText}
              onChange={(e) => setPromoText(e.target.value)}
              placeholder="Opcional"
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm focus:border-brand-primary focus:outline-none"
            />
            {errors.promotionalPrice && (
              <p className="mt-1 text-xs text-red-700">
                {errors.promotionalPrice}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="prod-serves"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Serve quantas pessoas?
            </label>
            <input
              id="prod-serves"
              type="number"
              min={1}
              max={50}
              value={servesCountText}
              onChange={(e) => setServesCountText(e.target.value)}
              placeholder="Ex.: 2"
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm focus:border-brand-primary focus:outline-none"
            />
          </div>
        </div>

        {/* Variações */}
        <div className="space-y-3 rounded-2xl border border-border-soft bg-surface p-3.5">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-ink">
            <input
              type="checkbox"
              checked={hasVariants}
              onChange={(e) => setHasVariants(e.target.checked)}
              className="h-4 w-4 accent-brand-primary"
            />
            Produto possui variações obrigatórias (ex.: 300ml / 500ml)
          </label>

          {hasVariants && (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="prod-variant-label"
                  className="mb-1 block text-xs font-semibold text-ink"
                >
                  Título da escolha
                </label>
                <input
                  id="prod-variant-label"
                  type="text"
                  value={variantLabel}
                  onChange={(e) => setVariantLabel(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border-soft bg-surface-card px-3 text-sm"
                />
              </div>

              <div className="space-y-2">
                {variants.map((variant, index) => (
                  <div
                    key={variant.id}
                    className="grid grid-cols-12 items-center gap-2 rounded-xl border border-border-soft bg-surface-card p-2.5"
                  >
                    <input
                      type="text"
                      value={variant.name}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((v, idx) =>
                            idx === index ? { ...v, name: e.target.value } : v,
                          ),
                        )
                      }
                      placeholder="Ex.: 300ml"
                      className="col-span-4 h-9 rounded-lg border border-border-soft px-2 text-xs"
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      value={variant.priceText}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((v, idx) =>
                            idx === index
                              ? { ...v, priceText: e.target.value }
                              : v,
                          ),
                        )
                      }
                      placeholder="Preço"
                      className="col-span-3 h-9 rounded-lg border border-border-soft px-2 text-xs"
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      value={variant.promoText}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((v, idx) =>
                            idx === index
                              ? { ...v, promoText: e.target.value }
                              : v,
                          ),
                        )
                      }
                      placeholder="Promo"
                      className="col-span-2 h-9 rounded-lg border border-border-soft px-2 text-xs"
                    />
                    <label className="col-span-2 flex cursor-pointer items-center justify-center gap-1 text-[11px] font-semibold">
                      <input
                        type="checkbox"
                        checked={variant.available}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((v, idx) =>
                              idx === index
                                ? { ...v, available: e.target.checked }
                                : v,
                            ),
                          )
                        }
                        className="accent-brand-primary"
                      />
                      Disp.
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setVariants((prev) =>
                          prev.filter((_, idx) => idx !== index),
                        )
                      }
                      aria-label="Remover variação"
                      className="col-span-1 flex cursor-pointer justify-center text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={handleAddVariant}
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar variação
              </Button>

              {errors.variants && (
                <p className="text-xs text-red-700">{errors.variants}</p>
              )}
            </div>
          )}
        </div>

        {/* Flags */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border-soft bg-surface p-2.5 text-xs font-semibold">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="accent-brand-primary"
            />
            Ativo
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border-soft bg-surface p-2.5 text-xs font-semibold">
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => setAvailable(e.target.checked)}
              className="accent-brand-primary"
            />
            Disponível
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border-soft bg-surface p-2.5 text-xs font-semibold">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="accent-brand-primary"
            />
            Destaque
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border-soft bg-surface p-2.5 text-xs font-semibold">
            <input
              type="checkbox"
              checked={isDailySpecial}
              onChange={(e) => setIsDailySpecial(e.target.checked)}
              className="accent-brand-primary"
            />
            Especial do Dia
          </label>
        </div>

        {errors.form && (
          <p className="text-xs font-semibold text-red-700">{errors.form}</p>
        )}

        <div className="flex justify-end gap-2 border-t border-border-soft pt-3">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            Salvar produto
          </Button>
        </div>
      </form>
    </Modal>
  );
}
