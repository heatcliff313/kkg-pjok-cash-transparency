"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  CircleAlert,
  CircleCheck,
  CircleX,
  LoaderCircle,
} from "lucide-react";
import { createClient } from "../../../../utils/supabase/client";
import {
  getSupabaseConfigErrorMessage,
  getSupabasePublicConfig,
} from "../../../../utils/supabase/config";

type Member = {
  id: string;
  full_name: string;
  school_name: string;
  status: "ACTIVE" | "INACTIVE";
};

type Payment = {
  month: number;
  amount_paid: number;
  paid_at: string;
};

type LoadState = {
  key: string;
  member: Member | null;
  payments: Payment[];
  error: string;
  canManage: boolean;
  authWarning: string;
};

export type MemberDuesInitialData = LoadState;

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

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  })
    .format(amount)
    .replace(/[\u00a0\u202f]/g, " ");
}

function formatDate(date: string) {
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return "Tanggal tidak tersedia";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parsedDate);
}

function getErrorMessage(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error
  ) {
    return String(error.message);
  }
  return error instanceof Error ? error.message : "Terjadi kesalahan.";
}

function getToggleStatus(value: unknown): "CHECKED" | "UNCHECKED" {
  if (
    typeof value === "object" &&
    value !== null &&
    "status" in value &&
    (value.status === "CHECKED" || value.status === "UNCHECKED")
  ) {
    return value.status;
  }
  throw new Error("Respons RPC toggle_member_dues tidak dikenali.");
}

export function MemberDuesDetail({
  initialData,
  memberId,
  year,
  backHref,
}: {
  initialData: MemberDuesInitialData;
  memberId: string;
  year: number;
  backHref: string;
}) {
  const isConfigured = Boolean(getSupabasePublicConfig());
  const requestKey = `${memberId}:${year}`;
  const [loadState, setLoadState] = useState<LoadState | null>(initialData);
  const currentState =
    loadState?.key === requestKey
      ? loadState
      : initialData.key === requestKey
        ? initialData
        : null;
  const member = currentState?.member ?? null;
  const payments = currentState?.payments ?? [];
  const canManage = currentState?.canManage ?? false;
  const authWarning = currentState?.authWarning ?? "";
  const isLoading = isConfigured && currentState === null;
  const errorMessage = isConfigured
    ? currentState?.error ?? ""
    : getSupabaseConfigErrorMessage();
  const [pendingMonth, setPendingMonth] = useState<number | null>(null);
  const [operationError, setOperationError] = useState("");

  const totalPaid = payments.reduce(
    (total, payment) => total + payment.amount_paid,
    0,
  );
  const paymentFor = (month: number) =>
    payments.find((payment) => payment.month === month);

  async function toggleMonth(month: number) {
    const existingPayment = paymentFor(month);
    if (
      existingPayment &&
      !window.confirm(`Batalkan pembayaran iuran bulan ${monthNames[month - 1]}?`)
    ) {
      return;
    }

    const client = createClient();
    if (!client) {
      setOperationError(getSupabaseConfigErrorMessage());
      return;
    }

    setPendingMonth(month);
    setOperationError("");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);
    try {
      const { data, error } = await client.rpc("toggle_member_dues", {
        p_member_id: memberId,
        p_year: year,
        p_month: month,
      }).abortSignal(controller.signal);
      if (error) throw error;

      const status = getToggleStatus(data);
      if (status === "CHECKED") {
        const { data: savedPayment, error: paymentError } = await client
          .from("dues_payments")
          .select("month, amount_paid, paid_at")
          .eq("member_id", memberId)
          .eq("year", year)
          .eq("month", month)
          .abortSignal(controller.signal)
          .maybeSingle();
        if (paymentError) throw paymentError;
        if (!savedPayment) {
          throw new Error("Pembayaran tersimpan, tetapi tidak ditemukan.");
        }
        setLoadState((current) => {
          const currentData =
            current?.key === requestKey ? current : initialData;
          return {
            ...currentData,
            payments: [
              ...currentData.payments.filter(
                (payment) => payment.month !== month,
              ),
              savedPayment,
            ].sort((a, b) => a.month - b.month),
          };
        });
      } else {
        setLoadState((current) => {
          const currentData =
            current?.key === requestKey ? current : initialData;
          return {
            ...currentData,
            payments: currentData.payments.filter(
              (payment) => payment.month !== month,
            ),
          };
        });
      }
    } catch (error) {
      setOperationError(
        controller.signal.aborted
          ? "Permintaan pembayaran melebihi batas waktu 20 detik."
          : `Pembayaran gagal diperbarui: ${getErrorMessage(error)}`,
      );
    } finally {
      clearTimeout(timeout);
      setPendingMonth(null);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-white px-3 text-sm font-semibold text-brand-navy transition hover:bg-slate-50"
        href={backHref}
      >
        <ArrowLeft aria-hidden="true" size={17} />
        Kembali
      </Link>

      <header className="mt-6">
        <p className="text-sm font-semibold text-brand-navy">
          {canManage ? "Kelola Iuran Anggota" : "Transparansi Iuran Anggota"}
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
          Rincian Pembayaran Iuran
        </h1>
      </header>

      {errorMessage ? (
        <div
          className="mt-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="alert"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 shrink-0" size={18} />
          <p className="break-words">{errorMessage}</p>
        </div>
      ) : null}
      {authWarning ? (
        <p
          className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"
          role="status"
        >
          {authWarning}
        </p>
      ) : null}

      {isLoading ? (
        <div aria-hidden="true" className="mt-6 animate-pulse space-y-8">
          <section className="grid gap-3 rounded-2xl border border-border bg-white p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-5">
            {Array.from({ length: 5 }, (_, index) => (
              <div className="space-y-3" key={`member-info-${index}`}>
                <div className="h-3 w-2/3 rounded bg-slate-200" />
                <div className="h-5 w-full rounded bg-slate-100" />
              </div>
            ))}
          </section>
          <section>
            <div className="mb-4 h-6 w-48 rounded bg-slate-200" />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
              {Array.from({ length: 8 }, (_, index) => (
                <article
                  className="min-h-36 rounded-xl border border-border bg-white p-4"
                  key={`month-skeleton-${index}`}
                >
                  <div className="h-4 w-2/3 rounded bg-slate-200" />
                  <div className="mt-4 h-6 w-1/2 rounded-full bg-slate-100" />
                  <div className="mt-4 h-3 w-2/3 rounded bg-slate-100" />
                </article>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {member && !isLoading && !errorMessage ? (
        <>
          <section
            aria-label="Informasi anggota"
            className="mt-6 grid gap-3 rounded-2xl border border-border bg-white p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-5"
          >
            <InfoItem label="Nama Lengkap" value={member.full_name} />
            <InfoItem label="Asal Sekolah" value={member.school_name} />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                Status
              </p>
              <span
                className={`mt-2 inline-flex rounded-full px-3 py-1 text-sm font-semibold ${
                  member.status === "ACTIVE"
                    ? "bg-income-badge text-income-text"
                    : "bg-inactive-badge text-inactive-text"
                }`}
              >
                {member.status === "ACTIVE" ? "Aktif" : "Non-Aktif"}
              </span>
            </div>
            <InfoItem label="Tahun" value={String(year)} />
            <InfoItem
              label="Total Iuran Terbayar"
              value={formatCurrency(totalPaid)}
            />
          </section>

          <section className="mt-8">
            <div className="mb-4">
              <h2 className="text-lg font-bold text-text-primary">
                Rincian Bulanan {year}
              </h2>
              <p className="mt-1 text-sm text-text-secondary">
                Status dan tanggal pembayaran iuran setiap bulan.
              </p>
            </div>
            {operationError ? (
              <p
                className="mb-4 rounded-lg border border-expense-icon/20 bg-expense-badge p-3 text-sm text-expense-text"
                role="alert"
              >
                {operationError}
              </p>
            ) : null}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
              {monthNames.map((month, index) => {
                const payment = paymentFor(index + 1);
                return (
                  <article
                    className="min-h-36 rounded-xl border border-border bg-white p-4"
                    key={month}
                  >
                    <h3 className="font-semibold text-text-primary">{month}</h3>
                    {payment ? (
                      <>
                        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-income-badge px-2.5 py-1 text-xs font-semibold text-income-text">
                          <CircleCheck aria-hidden="true" size={15} />
                          Lunas
                        </p>
                        <p className="mt-3 flex items-start gap-1.5 text-xs leading-5 text-text-secondary">
                          <CalendarDays
                            aria-hidden="true"
                            className="mt-0.5 shrink-0"
                            size={14}
                          />
                          {formatDate(payment.paid_at)}
                        </p>
                        <p className="mt-1 text-xs font-semibold tabular-nums text-text-primary">
                          {formatCurrency(payment.amount_paid)}
                        </p>
                      </>
                    ) : (
                      <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-expense-badge px-2.5 py-1 text-xs font-semibold text-expense-text">
                        <CircleX aria-hidden="true" size={15} />
                        Belum Bayar
                      </p>
                    )}
                    {canManage ? (
                      <button
                        aria-label={
                          payment
                            ? `Batalkan iuran bulan ${month}`
                            : `Tandai iuran bulan ${month} lunas`
                        }
                        aria-pressed={Boolean(payment)}
                        className="mt-4 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-brand-navy transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                        disabled={pendingMonth !== null}
                        onClick={() => void toggleMonth(index + 1)}
                        type="button"
                      >
                        {pendingMonth === index + 1 ? (
                          <LoaderCircle
                            aria-hidden="true"
                            className="animate-spin"
                            size={15}
                          />
                        ) : null}
                        {pendingMonth === index + 1
                          ? "Memproses..."
                          : payment
                            ? "Batalkan"
                            : "Tandai Lunas"}
                      </button>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
        {label}
      </p>
      <p className="mt-2 break-words font-semibold text-text-primary">{value}</p>
    </div>
  );
}
