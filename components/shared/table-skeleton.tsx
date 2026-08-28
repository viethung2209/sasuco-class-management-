/** Placeholder shown while the IndexedDB store is still rehydrating. */
export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-hidden>
      <div className="bg-muted h-9 animate-pulse rounded-md" />
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="bg-muted/60 h-12 animate-pulse rounded-md" />
      ))}
    </div>
  );
}
