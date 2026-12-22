export function PageSkeleton() {
  return (
    <div
      aria-label="Loading season data"
      className="mx-auto w-full max-w-[1600px] animate-pulse space-y-6 px-4 pb-10 pt-7 sm:px-7 sm:pt-9 lg:px-9"
      role="status"
    >
      <div className="flex h-[72px] items-center justify-between border-b border-white/[0.07]">
        <div className="h-5 w-36 rounded bg-white/[0.08]" />
        <div className="h-9 w-28 rounded-lg bg-white/[0.08]" />
      </div>
      <div className="h-8 w-64 rounded bg-white/[0.08]" />
      <div className="h-4 w-96 max-w-full rounded bg-white/[0.05]" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            className="h-40 rounded-xl border border-white/[0.06] bg-[#101318]"
            key={index}
          />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-72 rounded-xl border border-white/[0.06] bg-[#101318]" />
        <div className="h-72 rounded-xl border border-white/[0.06] bg-[#101318]" />
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
