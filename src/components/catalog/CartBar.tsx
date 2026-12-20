import { Link } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import {
  selectCartItemCount,
  selectCartSubtotal,
  useCartStore,
} from '../../stores/useCartStore';
import { formatCentsToBRL } from '../../utils/currency';

export function CartBar() {
  const items = useCartStore((state) => state.items);
  const count = selectCartItemCount(items);
  const subtotal = selectCartSubtotal(items);

  if (count === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-brand-primary-dark/20 bg-surface/95 p-3 backdrop-blur-md">
      <div className="mx-auto max-w-5xl">
        <Link
          to="/checkout"
          className="flex h-13 w-full items-center justify-between rounded-2xl bg-brand-primary px-4 text-white shadow-lg transition hover:bg-brand-primary-dark active:scale-[0.99]"
        >
          <span className="flex items-center gap-2.5">
            <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-brand-secondary px-2 text-xs font-extrabold text-ink">
              {count}
            </span>
            <ShoppingBag className="h-4 w-4" />
            <span className="text-sm font-bold">Ver sacola</span>
          </span>
          <span className="text-sm font-extrabold tabular-nums">
            {formatCentsToBRL(subtotal)}
          </span>
        </Link>
      </div>
    </div>
  );
}
