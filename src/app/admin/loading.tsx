export default function AdminLoading() {
  return (
    <main
      aria-busy="true"
      aria-label="Memuat halaman Admin"
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full animate-pulse space-y-3">
          <div className="h-9 w-64 rounded bg-slate-200" />
          <div className="h-4 max-w-md rounded bg-slate-100" />
        </div>
        <div className="h-11 w-36 animate-pulse rounded-lg bg-slate-200" />
      </div>
      <div className="mt-8 grid animate-pulse gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <article
            aria-hidden="true"
            className="rounded-xl border border-border bg-white p-5"
            key={`admin-card-${index}`}
          >
            <div className="h-4 w-2/3 rounded bg-slate-200" />
            <div className="mt-5 h-8 w-40 rounded bg-slate-200" />
            <div className="mt-2 h-3 w-1/2 rounded bg-slate-100" />
          </article>
        ))}
      </div>
      <div className="mt-8 animate-pulse">
        <div className="h-6 w-56 rounded bg-slate-200" />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="h-10 rounded bg-slate-100" />
          <div className="h-10 rounded bg-slate-100" />
        </div>
        <div className="mt-4 space-y-2 rounded-xl border border-border bg-white p-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              className="h-10 rounded bg-slate-100"
              key={`admin-row-${index}`}
            />
          ))}
        </div>
      </div>
    </main>
  );
}
