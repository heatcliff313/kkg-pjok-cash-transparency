"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CircleAlert,
  Eye,
  Search,
  Wallet,
  X,
} from "lucide-react";
import { getSupabasePublicConfig } from "../../utils/supabase/config";

type Member = {
  id: string;
  full_name: string;
  school_name: string;
  status: "ACTIVE" | "INACTIVE";
};

type DuesPayment = {
  member_id: string;
  year: number;
  month: number;
  amount_paid: number;
};

type CashTransaction = {
  id: string;
  type: "INCOME" | "EXPENSE";
  category: "MEMBER_DUES" | "OTHER_INCOME" | "ACTIVITY_EXPENSE";
  title: string;
  description: string | null;
  amount: number;
  transaction_date: string;
  proof_image_url: string | null;
};

type Settings = {
  organization_name: string;
  monthly_fee_amount: number;
};

export type PublicTransparencyInitialData = {
  year: number;
  members: Member[];
  payments: DuesPayment[];
  transactions: CashTransaction[];
  allTimeBalance: number;
  settings: Settings | null;
  errorMessage: string;
};

const monthNames = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
const currencyFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function formatCurrency(amount: number) {
  return currencyFormatter.format(amount).replace(/[\u00a0\u202f]/g, " ");
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}

function getCategoryLabel(category: CashTransaction["category"]) {
  if (category === "MEMBER_DUES") return "Iuran Anggota";
  if (category === "OTHER_INCOME") return "Pemasukan Lainnya";
  return "Pengeluaran Kegiatan";
}

export function PublicTransparencyView({
  initialData,
  mode = "public",
}: {
  initialData: PublicTransparencyInitialData;
  mode?: "public" | "dashboard";
}) {
  const currentYear = new Date().getFullYear();
  const isSupabaseConfigured = Boolean(getSupabasePublicConfig());
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const selectedYear = initialData.year;
  const [activeTab, setActiveTab] = useState<"dues" | "cash">(
    mode === "dashboard" ? "cash" : "dues",
  );
  const {
    allTimeBalance,
    errorMessage,
    members,
    payments,
    settings,
    transactions,
  } = initialData;
  const [searchText, setSearchText] = useState("");
  const [transactionType, setTransactionType] = useState("ALL");
  const [transactionMonth, setTransactionMonth] = useState("ALL");
  const [selectedProof, setSelectedProof] = useState<CashTransaction | null>(
    null,
  );
  const isLoading = isPending;
  const visibleErrorMessage = isLoading ? "" : errorMessage;

  const yearOptions = Array.from(
    { length: 7 },
    (_, index) => Math.max(currentYear, 2026) - index,
  );
  const selectedYearTransactions = useMemo(
    () =>
      transactions.filter(
        (transaction) =>
          new Date(`${transaction.transaction_date}T00:00:00`).getFullYear() ===
          selectedYear,
      ),
    [selectedYear, transactions],
  );
  const selectedYearIncome = selectedYearTransactions
    .filter((transaction) => transaction.type === "INCOME")
    .reduce((total, transaction) => total + transaction.amount, 0);
  const selectedYearExpense = selectedYearTransactions
    .filter((transaction) => transaction.type === "EXPENSE")
    .reduce((total, transaction) => total + transaction.amount, 0);

  const visibleMembers = members.filter((member) => {
    const paidThisYear = payments.some((payment) => payment.member_id === member.id);
    const matchesStatus = member.status === "ACTIVE" || paidThisYear;
    const search = searchText.trim().toLocaleLowerCase("id-ID");
    const matchesSearch =
      !search ||
      member.full_name.toLocaleLowerCase("id-ID").includes(search) ||
      member.school_name.toLocaleLowerCase("id-ID").includes(search);
    return matchesStatus && matchesSearch;
  });

  const filteredTransactions = transactions.filter((transaction) => {
    const date = new Date(`${transaction.transaction_date}T00:00:00`);
    const matchesType =
      transactionType === "ALL" || transaction.type === transactionType;
    const matchesMonth =
      transactionMonth === "ALL" ||
      date.getMonth() + 1 === Number(transactionMonth);
    return date.getFullYear() === selectedYear && matchesType && matchesMonth;
  });

  const cardValue = (amount: number) =>
    visibleErrorMessage ? "—" : formatCurrency(amount);

  return (
    <main className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
            {mode === "dashboard"
              ? "Dashboard Ringkasan Kas"
              : `Transparansi Kas ${
                  settings?.organization_name ?? "KKG PJOK Denpasar Timur"
                }`}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">
            {mode === "dashboard"
              ? "Pantau saldo, pemasukan, pengeluaran, dan bukti transaksi kas."
              : "Informasi pembayaran iuran anggota dan catatan arus kas kegiatan."}
          </p>
        </div>
        <label className="flex items-center gap-3 text-sm font-semibold text-text-secondary">
          Tahun
          <select
            aria-label="Pilih tahun laporan"
            className="min-h-11 rounded-lg border border-border bg-white px-3 text-sm font-semibold text-text-primary outline-none focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10"
            disabled={isLoading}
            onChange={(event) => {
              const nextYear = Number(event.target.value);
              startTransition(() => {
                router.push(`?year=${nextYear}`, { scroll: false });
              });
            }}
            value={selectedYear}
          >
            {yearOptions.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>
      </section>

      {visibleErrorMessage ? (
        <section
          className="mt-6 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-start"
          role="alert"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 shrink-0" size={19} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">
              {mode === "dashboard"
                ? "Ringkasan kas belum tersedia"
                : "Transparansi kas belum tersedia"}
            </p>
            <p className="mt-1 break-words text-sm leading-6">
              {visibleErrorMessage}
            </p>
          </div>
          {isSupabaseConfigured ? (
            <button
              className="min-h-10 shrink-0 rounded-lg border border-amber-300 px-3 text-sm font-semibold hover:bg-amber-100"
              onClick={() =>
                startTransition(() => {
                  router.refresh();
                })
              }
              type="button"
            >
              Coba lagi
            </button>
          ) : null}
        </section>
      ) : null}

      <section
        aria-label="Ringkasan kas"
        className="mt-8 grid gap-4 md:grid-cols-3"
      >
        <SummaryCard
          icon={<Wallet aria-hidden="true" size={19} />}
          label="Total Sisa Saldo"
          value={cardValue(allTimeBalance)}
          detail="Saldo bersih sepanjang waktu"
          tone="navy"
          isLoading={isLoading}
        />
        <SummaryCard
          icon={<ArrowDownLeft aria-hidden="true" size={19} />}
          label={`Total Pemasukan ${selectedYear}`}
          value={cardValue(selectedYearIncome)}
          detail="Pemasukan pada tahun terpilih"
          tone="income"
          isLoading={isLoading}
        />
        <SummaryCard
          icon={<ArrowUpRight aria-hidden="true" size={19} />}
          label={`Total Pengeluaran ${selectedYear}`}
          value={cardValue(selectedYearExpense)}
          detail="Pengeluaran pada tahun terpilih"
          tone="expense"
          isLoading={isLoading}
        />
      </section>

      <section className="mt-10">
        {mode === "public" ? (
          <div
            aria-label="Data transparansi"
            className="flex gap-1 overflow-x-auto border-b border-border sm:gap-2"
            role="tablist"
          >
            <button
              aria-controls="dues-panel"
              aria-selected={activeTab === "dues"}
              className={`min-h-12 min-w-0 flex-1 whitespace-normal border-b-2 px-2 py-2 text-center text-xs font-semibold leading-tight transition sm:flex-none sm:shrink-0 sm:whitespace-nowrap sm:px-4 sm:py-0 sm:text-sm ${
                activeTab === "dues"
                  ? "border-brand-navy text-brand-navy"
                  : "border-transparent text-text-secondary hover:text-text-primary"
              }`}
              id="dues-tab"
              onClick={() => setActiveTab("dues")}
              role="tab"
              type="button"
            >
              Iuran Anggota
            </button>
            <button
              aria-controls="cash-panel"
              aria-selected={activeTab === "cash"}
              className={`min-h-12 min-w-0 flex-1 whitespace-normal border-b-2 px-2 py-2 text-center text-xs font-semibold leading-tight transition sm:flex-none sm:shrink-0 sm:whitespace-nowrap sm:px-4 sm:py-0 sm:text-sm ${
                activeTab === "cash"
                  ? "border-brand-navy text-brand-navy"
                  : "border-transparent text-text-secondary hover:text-text-primary"
              }`}
              id="cash-tab"
              onClick={() => setActiveTab("cash")}
              role="tab"
              type="button"
            >
              Alur Kas &amp; Bukti Kegiatan
            </button>
          </div>
        ) : null}

        {mode === "public" && activeTab === "dues" ? (
          <section aria-labelledby="dues-tab" id="dues-panel" role="tabpanel">
            <div className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-text-primary">
                  Iuran Anggota
                </h2>
                <p className="mt-1 text-sm text-text-secondary">
                  {settings
                    ? `Iuran bulanan ${formatCurrency(settings.monthly_fee_amount)}`
                    : `Tahun ${selectedYear}`}
                </p>
              </div>
              <label className="relative block w-full sm:max-w-xs">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={17}
                />
                <input
                  aria-label="Cari nama anggota atau sekolah"
                  className="min-h-11 w-full rounded-lg border border-border bg-white pl-10 pr-3 text-sm outline-none focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10"
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder="Cari nama atau sekolah"
                  type="search"
                  value={searchText}
                />
              </label>
            </div>
            <div className="space-y-3">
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
                        aria-label={`Cek kas iuran ${member.full_name}`}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-brand-navy px-3 text-sm font-semibold text-white transition hover:bg-brand-hover"
                        href={`/anggota/${member.id}?year=${selectedYear}`}
                      >
                        Cek Kas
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
                    <div className="mt-4 h-9 w-full rounded-lg bg-slate-100 sm:hidden" />
                  </article>
                ))
              ) : null}
              {!isLoading &&
              !visibleErrorMessage &&
              visibleMembers.length === 0 ? (
                <p className="rounded-xl border border-border bg-white px-4 py-10 text-center text-sm text-text-secondary">
                  {searchText
                    ? "Tidak ada anggota yang cocok dengan pencarian."
                    : "Belum ada data anggota untuk ditampilkan."}
                </p>
              ) : null}
            </div>
          </section>
        ) : (
          <section
            aria-label={mode === "dashboard" ? "Alur Kas dan Bukti Kegiatan" : undefined}
            aria-labelledby={mode === "public" ? "cash-tab" : undefined}
            id={mode === "public" ? "cash-panel" : undefined}
            role={mode === "public" ? "tabpanel" : undefined}
          >
            <div className="flex flex-col gap-4 py-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-semibold text-text-primary">
                  {mode === "dashboard"
                    ? "Alur Kas & Bukti Kegiatan"
                    : "Catatan Alur Kas"}
                </h2>
                <p className="mt-1 text-sm text-text-secondary">
                  Pemasukan, pengeluaran, dan bukti kegiatan tahun {selectedYear}.
                </p>
              </div>
              <div className="grid w-full grid-cols-2 gap-3 sm:w-auto">
                <label className="flex flex-col gap-1 text-sm text-text-secondary">
                  Jenis
                  <select
                    aria-label="Filter jenis transaksi"
                    className="min-h-10 w-full rounded-lg border border-border bg-white px-3 text-sm text-text-primary"
                    onChange={(event) => setTransactionType(event.target.value)}
                    value={transactionType}
                  >
                    <option value="ALL">Semua</option>
                    <option value="INCOME">Pemasukan</option>
                    <option value="EXPENSE">Pengeluaran</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm text-text-secondary">
                  Bulan
                  <select
                    aria-label="Filter bulan transaksi"
                    className="min-h-10 w-full rounded-lg border border-border bg-white px-3 text-sm text-text-primary"
                    onChange={(event) => setTransactionMonth(event.target.value)}
                    value={transactionMonth}
                  >
                    <option value="ALL">Semua</option>
                    {monthNames.map((month, index) => (
                      <option key={month} value={index + 1}>
                        {month}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filteredTransactions.map((transaction) => {
                const isIncome = transaction.type === "INCOME";
                return (
                  <article
                    className="flex min-w-0 flex-col rounded-xl border border-border bg-white p-4 shadow-sm"
                    key={transaction.id}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="break-words font-semibold text-text-primary">
                          {transaction.title}
                        </h3>
                        <p className="mt-1 text-xs text-text-secondary">
                          {formatDate(transaction.transaction_date)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                          isIncome
                            ? "bg-income-badge text-income-text"
                            : "bg-expense-badge text-expense-text"
                        }`}
                      >
                        {isIncome ? "Pemasukan" : "Pengeluaran"}
                      </span>
                    </div>
                    <p className="mt-3 min-h-10 line-clamp-2 text-sm leading-5 text-text-secondary">
                      {transaction.description || "Tanpa keterangan tambahan."}
                    </p>
                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
                      <p
                        className={`currency font-bold ${
                          isIncome ? "text-income-text" : "text-expense-text"
                        }`}
                      >
                        {isIncome ? "+" : "-"}{" "}
                        {formatCurrency(transaction.amount)}
                      </p>
                      <button
                        className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-brand-navy transition hover:bg-slate-50"
                        onClick={() => setSelectedProof(transaction)}
                        type="button"
                      >
                        <Eye aria-hidden="true" size={15} />
                        Detail
                      </button>
                    </div>
                  </article>
                );
              })}
              {!isLoading &&
              !visibleErrorMessage &&
              filteredTransactions.length === 0 ? (
                <p className="rounded-xl border border-border bg-white px-4 py-10 text-center text-sm text-text-secondary md:col-span-2 xl:col-span-3">
                  Belum ada transaksi yang sesuai dengan filter.
                </p>
              ) : null}
              {isLoading
                ? Array.from({ length: 3 }, (_, index) => (
                    <article
                      aria-hidden="true"
                      className="animate-pulse rounded-xl border border-border bg-white p-4"
                      key={`transaction-skeleton-${index}`}
                    >
                      <div className="h-4 w-2/3 rounded bg-slate-200" />
                      <div className="mt-2 h-3 w-1/3 rounded bg-slate-100" />
                      <div className="mt-5 h-10 rounded bg-slate-100" />
                      <div className="mt-4 h-9 rounded bg-slate-100" />
                    </article>
                  ))
                : null}
            </div>
          </section>
        )}
      </section>

      {selectedProof ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelectedProof(null);
          }}
          role="presentation"
        >
          <section
            aria-labelledby="proof-title"
            aria-modal="true"
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7"
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2
                  className="text-lg font-bold text-text-primary"
                  id="proof-title"
                >
                  Detail Kas &amp; Bukti
                </h2>
              </div>
              <button
                aria-label="Tutup detail transaksi"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-text-secondary hover:bg-slate-100"
                onClick={() => setSelectedProof(null)}
                type="button"
              >
                <X aria-hidden="true" size={20} />
              </button>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <h3 className="break-words text-base font-bold text-text-primary">
                {selectedProof.title}
              </h3>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  selectedProof.type === "INCOME"
                    ? "bg-income-badge text-income-text"
                    : "bg-expense-badge text-expense-text"
                }`}
              >
                {selectedProof.type === "INCOME" ? "Pemasukan" : "Pengeluaran"}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-text-secondary">
                {getCategoryLabel(selectedProof.category)}
              </span>
            </div>
            <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                  Tanggal
                </p>
                <p className="mt-1 text-sm font-medium text-text-primary">
                  {formatDate(selectedProof.transaction_date)}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                  Nominal
                </p>
                <p
                  className={`currency mt-1 text-sm font-bold ${
                    selectedProof.type === "INCOME"
                      ? "text-income-text"
                      : "text-expense-text"
                  }`}
                >
                  {selectedProof.type === "INCOME" ? "+" : "-"}{" "}
                  {formatCurrency(selectedProof.amount)}
                </p>
              </div>
            </div>
            <section className="mt-5">
              <h3 className="text-sm font-semibold text-text-primary">
                Keterangan
              </h3>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-text-secondary">
                {selectedProof.description || "Tidak ada keterangan transaksi."}
              </p>
            </section>
            {selectedProof.proof_image_url ? (
              <Image
                alt={`Bukti transaksi: ${selectedProof.title}`}
                className="mt-5 h-auto max-h-[60vh] w-full rounded-lg object-contain"
                height={1200}
                src={selectedProof.proof_image_url}
                unoptimized
                width={1600}
              />
            ) : (
              <p className="mt-5 rounded-lg border border-border bg-slate-50 px-4 py-5 text-center text-sm text-text-secondary">
                Tidak ada lampiran foto bukti untuk transaksi ini
              </p>
            )}
            <div className="mt-6 flex justify-end border-t border-border pt-4">
              <button
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-brand-navy px-4 text-sm font-semibold text-white transition hover:bg-brand-hover"
                onClick={() => setSelectedProof(null)}
                type="button"
              >
                Tutup
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}

type SummaryCardProps = {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
  tone: "navy" | "income" | "expense";
  isLoading: boolean;
};

function SummaryCard({
  icon,
  label,
  value,
  detail,
  tone,
  isLoading,
}: SummaryCardProps) {
  const tones = {
    navy: "bg-slate-100 text-brand-navy",
    income: "bg-income-badge text-income-text",
    expense: "bg-expense-badge text-expense-text",
  };

  return (
    <article className="rounded-xl border border-border bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center gap-3">
        <span
          className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${tones[tone]}`}
        >
          {icon}
        </span>
        <h2 className="text-sm font-semibold text-text-secondary">{label}</h2>
      </div>
      {isLoading ? (
        <div
          aria-label="Memuat ringkasan saldo"
          className="mt-5 h-8 w-40 animate-pulse rounded bg-slate-200 sm:h-9"
        />
      ) : (
        <p className="currency mt-5 text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
          {value}
        </p>
      )}
      <p className="mt-2 text-xs text-text-secondary">{detail}</p>
    </article>
  );
}
