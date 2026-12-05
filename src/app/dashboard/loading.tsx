export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="hidden border-r border-border-subtle bg-forest px-5 py-6 lg:block">
        <div className="h-9 w-40 animate-pulse rounded-lg bg-white/15" />
        <div className="mt-8 space-y-2">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div
              key={item}
              className="h-10 animate-pulse rounded-xl bg-white/10"
            />
          ))}
        </div>
      </aside>
      <div className="flex flex-col">
        <div className="h-16 border-b border-border-subtle bg-surface px-6" />
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
          <div className="h-9 w-64 animate-pulse rounded-lg bg-muted-surface" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((card) => (
              <div
                key={card}
                className="h-28 animate-pulse rounded-xl border border-border-subtle bg-surface"
              />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-xl border border-border-subtle bg-surface" />
        </main>
      </div>
    </div>
  );
}
