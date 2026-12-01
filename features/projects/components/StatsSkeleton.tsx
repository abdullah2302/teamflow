export function StatsSkeleton({
  count = 4,
  label = "Loading stats",
}: {
  count?: number;
  label?: string;
}) {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-pulse">
      <span className="sr-only">{label}</span>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="border-edge bg-surface h-28 rounded-[1.25rem] border-2 shadow-[5px_5px_0_0_var(--color-edge)]"
          />
        ))}
      </div>
    </div>
  );
}
