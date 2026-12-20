import type { Category } from '../../types/catalog';

interface CategoryNavProps {
  categories: Category[];
  activeSlug?: string;
  onSelectCategory?: (category: Category) => void;
}

export function CategoryNav({
  categories,
  activeSlug,
  onSelectCategory,
}: CategoryNavProps) {
  if (categories.length === 0) return null;

  return (
    <nav
      aria-label="Categorias do cardápio"
      className="sticky top-0 z-20 -mx-4 border-b border-border-soft bg-surface/95 px-4 py-2.5 backdrop-blur-sm"
    >
      <div className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {categories.map((category) => {
          const isActive = activeSlug === category.slug;
          return (
            <button
              key={category.id}
              type="button"
              onClick={() => {
                if (onSelectCategory) {
                  onSelectCategory(category);
                  return;
                }
                const target = document.getElementById(`cat-${category.slug}`);
                target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                isActive
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'border border-border-soft bg-surface-card text-ink hover:border-brand-secondary hover:bg-brand-accent/40'
              }`}
            >
              {category.name}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
