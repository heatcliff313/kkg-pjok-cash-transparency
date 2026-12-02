"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CircleAlert,
  Search,
} from "lucide-react";

type Member = {
  id: string;
  full_name: string;
  school_name: string;
  status: "ACTIVE" | "INACTIVE";
};

type Payment = {
  member_id: string;
  year: number;
  month: number;
  amount_paid: number;
};

export type DuesMatrixInitialData = {
  year: number;
  members: Member[];
  payments: Payment[];
  monthlyFee: number | null;
  errorMessage: string;
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  })
    .format(amount)
    .replace(/[\u00a0\u202f]/g, " ");
}

export function DuesMatrix({
  initialData,
}: {
  initialData: DuesMatrixInitialData;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const year = initialData.year;
  const { members, monthlyFee, payments } = initialData;
  const [search, setSearch] = useState("");
  const isLoading = isPending;
  const visibleError = isLoading ? "" : initialData.errorMessage;

  const visibleMembers = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase("id-ID");
    return members.filter(
      (member) =>
        !normalized ||
        member.full_name.toLocaleLowerCase("id-ID").includes(normalized) ||
        member.school_name.toLocaleLowerCase("id-ID").includes(normalized),
    );
  }, [members, search]);

  const yearOptions = Array.from(
    { length: 7 },
    (_, index) => Math.max(new Date().getFullYear(), 2026) - index,
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-brand-navy">Area Pengurus</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-text-primary">
            Iuran Anggota
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            Pantau progres pembayaran anggota dan buka rincian untuk mengelola iuran.
          </p>
        </div>
        <label className="flex items-center gap-3 text-sm font-semibold text-text-secondary">
          Tahun
          <select
            aria-label="Pilih tahun matriks"
            className="min-h-11 w-full max-w-full rounded-lg border border-border bg-white px-3 text-sm text-text-primary"
            disabled={isLoading}
            onChange={(event) => {
              const nextYear = Number(event.target.value);
              startTransition(() => {
                router.push(`?year=${nextYear}`, { scroll: false });
              });
            }}
            value={year}
          >
            {yearOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      </div>

      {visibleError ? (
        <div
          className="mt-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="alert"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 shrink-0" size={18} />
          <p>{visibleError}</p>
        </div>
      ) : null}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-text-secondary">
          {monthlyFee === null
            ? "Nominal iuran mengikuti pengaturan sistem."
            : `Iuran bulanan ${formatCurrency(monthlyFee)}`}
        </p>
        <label className="relative block w-full sm:max-w-xs">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            size={17}
          />
          <input
            aria-label="Cari anggota berdasarkan nama atau sekolah"
            className="min-h-11 w-full rounded-lg border border-border bg-white pl-10 pr-3 text-sm outline-none focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari nama atau sekolah"
            type="search"
            value={search}
          />
        </label>
      </div>

      <div className="mt-4 space-y-3">
        {visibleMembers.map((member) => {
            const paidMonths = new Set(
              payments
                .filter((payment) => payment.member_id === member.id)
                .map((payment) => payment.month),
            ).size;

            return (
              <article
                className="flex flex-col gap-3 rounded-xl border border-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                key={member.id}
              >
                <div className="min-w-0">
                  <p className="break-words font-semibold text-text-primary">
                    {member.full_name}
                    {member.status === "INACTIVE" ? (
                      <span className="ml-2 inline-flex rounded-full bg-inactive-badge px-2 py-0.5 align-middle text-[10px] font-semibold text-inactive-text">
                        Non-Aktif
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 break-words text-sm text-text-secondary">
                    {member.school_name}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3 sm:shrink-0">
                  <span className="inline-flex min-h-8 items-center rounded-full bg-slate-100 px-3 text-xs font-semibold tabular-nums text-text-secondary">
                    {paidMonths}/12 Bulan
                  </span>
                  <Link
                    aria-label={`Detail kas iuran ${member.full_name}`}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-brand-navy px-3 text-sm font-semibold text-white transition hover:bg-brand-hover"
                    href={`/admin/dues/${member.id}?year=${year}`}
                  >
                    Detail Kas
                    <ArrowRight aria-hidden="true" size={15} />
                  </Link>
                </div>
              </article>
            );
        })}
        {isLoading ? (
          Array.from({ length: 3 }, (_, index) => (
            <article
              aria-hidden="true"
              className="animate-pulse rounded-xl border border-border bg-white p-4"
              key={`member-skeleton-${index}`}
            >
              <div className="h-4 w-2/5 rounded bg-slate-200" />
              <div className="mt-2 h-3 w-1/3 rounded bg-slate-200" />
              <div className="mt-4 h-9 w-28 rounded-lg bg-slate-100" />
            </article>
          ))
        ) : null}
        {!isLoading && !visibleError && visibleMembers.length === 0 ? (
          <p className="rounded-xl border border-border bg-white px-4 py-10 text-center text-sm text-text-secondary">
            {search
              ? "Tidak ada anggota yang cocok dengan pencarian."
              : "Belum ada data anggota."}
          </p>
        ) : null}
      </div>
    </main>
  );
}
