interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-stone-200/80 ${className}`}
    />
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="flex items-stretch gap-2.5 rounded-2xl border border-border-soft bg-surface-card p-2.5 sm:gap-3 sm:p-3">
      <div className="flex flex-1 flex-col justify-between gap-1.5">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
        <Skeleton className="h-7 w-28" />
      </div>
      <Skeleton className="h-[88px] w-[88px] shrink-0 self-center rounded-xl sm:h-24 sm:w-24" />
    </div>
  );
}
