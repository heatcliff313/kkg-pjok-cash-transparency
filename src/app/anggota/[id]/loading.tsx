export default function MemberDuesLoading() {
  return (
    <>
      <header
        aria-hidden="true"
        className="h-16 animate-pulse border-b border-border bg-white px-4 py-5 sm:px-6"
      >
        <div className="mx-auto h-5 max-w-7xl rounded bg-slate-200" />
      </header>
      <main
        aria-busy="true"
        aria-label="Memuat rincian iuran anggota"
        className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8"
      >
        <div className="h-10 w-28 animate-pulse rounded-lg bg-slate-200" />
        <div className="mt-6 animate-pulse space-y-3">
          <div className="h-4 w-48 rounded bg-slate-200" />
          <div className="h-8 w-80 max-w-full rounded bg-slate-200" />
        </div>
        <section className="mt-6 grid animate-pulse gap-3 rounded-2xl border border-border bg-white p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-5">
          {Array.from({ length: 5 }, (_, index) => (
            <div className="space-y-3" key={`member-loading-info-${index}`}>
              <div className="h-3 w-2/3 rounded bg-slate-200" />
              <div className="h-5 w-full rounded bg-slate-100" />
            </div>
          ))}
        </section>
        <section className="mt-8">
          <div className="mb-4 h-6 w-48 animate-pulse rounded bg-slate-200" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            {Array.from({ length: 8 }, (_, index) => (
              <article
                className="min-h-36 animate-pulse rounded-xl border border-border bg-white p-4"
                key={`member-loading-month-${index}`}
              >
                <div className="h-4 w-2/3 rounded bg-slate-200" />
                <div className="mt-4 h-6 w-1/2 rounded-full bg-slate-100" />
                <div className="mt-4 h-3 w-2/3 rounded bg-slate-100" />
              </article>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
