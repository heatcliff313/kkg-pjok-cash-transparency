"use client";

import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useState } from "react";
import { CircleAlert, Download, FileSpreadsheet, FileText } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "../../../../utils/supabase/client";
import {
  getSupabaseConfigErrorMessage,
  getSupabasePublicConfig,
} from "../../../../utils/supabase/config";

type Member = {
  id: string;
  full_name: string;
  school_name: string;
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
};

type CashSummary = {
  openingBalance: number;
  totalIncome: number;
  totalExpense: number;
  closingBalance: number;
  transactions: CashTransaction[];
};

type ReportType = "matrix" | "cash";
type FileFormat = "xlsx" | "pdf";

const pageSize = 1000;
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
const shortMonthNames = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];
const formatNumber = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});
const formatCurrency = (amount: number) =>
  `Rp ${formatNumber.format(amount)}`;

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

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getPeriod(year: number, period: "YEAR" | "MONTH", month: number) {
  const start = period === "MONTH"
    ? `${year}-${String(month).padStart(2, "0")}-01`
    : `${year}-01-01`;
  const endExclusive = period === "MONTH"
    ? month === 12
      ? `${year + 1}-01-01`
      : `${year}-${String(month + 1).padStart(2, "0")}-01`
    : `${year + 1}-01-01`;
  const label = period === "MONTH"
    ? `${monthNames[month - 1]} ${year}`
    : `Tahun ${year}`;

  return { start, endExclusive, label };
}

async function loadMembers(client: SupabaseClient, signal: AbortSignal) {
  const rows: Member[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client
      .from("members")
      .select("id, full_name, school_name")
      .order("full_name")
      .range(offset, offset + pageSize - 1)
      .abortSignal(signal);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

async function loadPayments(
  client: SupabaseClient,
  year: number,
  signal: AbortSignal,
) {
  const rows: DuesPayment[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client
      .from("dues_payments")
      .select("member_id, year, month, amount_paid")
      .eq("year", year)
      .order("member_id")
      .order("month")
      .range(offset, offset + pageSize - 1)
      .abortSignal(signal);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

async function loadTransactions(
  client: SupabaseClient,
  signal: AbortSignal,
) {
  const rows: CashTransaction[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client
      .from("transactions")
      .select("id, type, category, title, description, amount, transaction_date")
      .order("transaction_date")
      .order("id")
      .range(offset, offset + pageSize - 1)
      .abortSignal(signal);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

function getCashSummary(
  transactions: CashTransaction[],
  year: number,
  period: "YEAR" | "MONTH",
  month: number,
): CashSummary {
  const { start, endExclusive } = getPeriod(year, period, month);
  const openingBalance = transactions
    .filter((transaction) => transaction.transaction_date < start)
    .reduce(
      (balance, transaction) =>
        balance +
        (transaction.type === "INCOME"
          ? transaction.amount
          : -transaction.amount),
      0,
    );
  const periodTransactions = transactions.filter(
    (transaction) =>
      transaction.transaction_date >= start &&
      transaction.transaction_date < endExclusive,
  );
  const totalIncome = periodTransactions
    .filter((transaction) => transaction.type === "INCOME")
    .reduce((total, transaction) => total + transaction.amount, 0);
  const totalExpense = periodTransactions
    .filter((transaction) => transaction.type === "EXPENSE")
    .reduce((total, transaction) => total + transaction.amount, 0);

  return {
    openingBalance,
    totalIncome,
    totalExpense,
    closingBalance: openingBalance + totalIncome - totalExpense,
    transactions: periodTransactions,
  };
}

function paymentIndex(payments: DuesPayment[]) {
  return new Map(
    payments.map((payment) => [
      `${payment.member_id}:${payment.month}`,
      payment.amount_paid,
    ]),
  );
}

function createMatrixRows(members: Member[], payments: DuesPayment[]) {
  const amounts = paymentIndex(payments);
  return members.map((member, index) => {
    const monthlyAmounts = Array.from({ length: 12 }, (_, monthIndex) => {
      return amounts.get(`${member.id}:${monthIndex + 1}`) ?? null;
    });
    const total = monthlyAmounts.reduce<number>(
      (sum, amount) => sum + (amount ?? 0),
      0,
    );
    return [
      index + 1,
      member.full_name,
      member.school_name,
      ...monthlyAmounts,
      total,
    ];
  });
}

async function exportMatrixXlsx(
  members: Member[],
  payments: DuesPayment[],
  year: number,
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "KKG PJOK Denpasar Timur";
  const sheet = workbook.addWorksheet("Matriks Iuran");
  const title = sheet.addRow([
    `REKAP MATRIKS IURAN KKG PJOK DENPASAR TIMUR - ${year}`,
  ]);
  sheet.mergeCells(1, 1, 1, 16);
  title.font = { bold: true, size: 14, color: { argb: "FF0F294A" } };
  sheet.addRow([]);
  const header = sheet.addRow([
    "No",
    "Nama Anggota",
    "Asal Sekolah",
    ...monthNames,
    "Total Bayar",
  ]);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F294A" },
  };
  sheet.addRows(createMatrixRows(members, payments));
  sheet.autoFilter = {
    from: { row: 3, column: 1 },
    to: { row: 3, column: 16 },
  };
  sheet.views = [{ state: "frozen", xSplit: 3, ySplit: 3 }];
  sheet.columns = [
    { width: 7 },
    { width: 30 },
    { width: 28 },
    ...Array.from({ length: 12 }, () => ({ width: 14 })),
    { width: 17 },
  ];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber < 4) return;
    row.eachCell((cell, columnNumber) => {
      if (columnNumber >= 4) cell.numFmt = '"Rp" #,##0';
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `rekap-matriks-iuran-${year}.xlsx`,
  );
}

function exportMatrixPdf(
  members: Member[],
  payments: DuesPayment[],
  year: number,
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("KKG PJOK DENPASAR TIMUR", 14, 14);
  doc.setFontSize(10);
  doc.text(`Rekap Matriks Iuran Anggota - ${year}`, 14, 21);

  const amounts = paymentIndex(payments);
  const body = members.map((member, index) => {
    const monthlyAmounts = Array.from({ length: 12 }, (_, monthIndex) => {
      const amount = amounts.get(`${member.id}:${monthIndex + 1}`);
      return amount === undefined ? "-" : formatNumber.format(amount);
    });
    const total = monthlyAmounts.reduce((sum, amount, monthIndex) => {
      const rawAmount = amounts.get(`${member.id}:${monthIndex + 1}`) ?? 0;
      return sum + rawAmount;
    }, 0);
    return [
      String(index + 1),
      member.full_name,
      member.school_name,
      ...monthlyAmounts,
      formatNumber.format(total),
    ];
  });

  autoTable(doc, {
    head: [["No", "Nama Anggota", "Asal Sekolah", ...shortMonthNames, "Total"]],
    body,
    startY: 27,
    styles: { fontSize: 6.5, cellPadding: 1.5, overflow: "linebreak" },
    headStyles: { fillColor: [15, 41, 74] },
    columnStyles: {
      0: { cellWidth: 8, halign: "center" },
      1: { cellWidth: 38 },
      2: { cellWidth: 34 },
      15: { cellWidth: 18, halign: "right" },
    },
  });
  doc.save(`rekap-matriks-iuran-${year}.pdf`);
}

function addWorkbookHeader(sheet: ExcelJS.Worksheet, title: string) {
  const titleRow = sheet.addRow(["KKG PJOK DENPASAR TIMUR"]);
  sheet.mergeCells(1, 1, 1, 5);
  titleRow.font = { bold: true, size: 14, color: { argb: "FF0F294A" } };
  const reportRow = sheet.addRow([title]);
  sheet.mergeCells(2, 1, 2, 5);
  reportRow.font = { bold: true, size: 12 };
}

async function exportCashXlsx(summary: CashSummary, label: string) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "KKG PJOK Denpasar Timur";
  const sheet = workbook.addWorksheet("Laporan Arus Kas");
  addWorkbookHeader(sheet, `Laporan Arus Kas - ${label}`);
  sheet.addRow([]);
  const summaryRows = [
    ["Periode", label],
    ["Saldo Awal", summary.openingBalance],
    ["Total Pemasukan", summary.totalIncome],
    ["Total Pengeluaran", summary.totalExpense],
    ["Saldo Akhir", summary.closingBalance],
  ];
  summaryRows.forEach((row) => sheet.addRow(row));
  for (let rowNumber = 5; rowNumber <= 8; rowNumber += 1) {
    sheet.getCell(rowNumber, 2).numFmt = '"Rp" #,##0';
  }

  sheet.addRow([]);
  const header = sheet.addRow([
    "Tanggal",
    "Arus",
    "Kategori",
    "Keterangan",
    "Nominal",
  ]);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F294A" },
  };
  summary.transactions.forEach((transaction) => {
    sheet.addRow([
      transaction.transaction_date,
      transaction.type === "INCOME" ? "Pemasukan" : "Pengeluaran",
      transaction.category,
      [
        transaction.title,
        transaction.description?.trim(),
      ].filter(Boolean).join(" - "),
      transaction.amount,
    ]);
  });
  const detailHeaderRow = 10;
  sheet.autoFilter = {
    from: { row: detailHeaderRow, column: 1 },
    to: { row: detailHeaderRow, column: 5 },
  };
  sheet.views = [{ state: "frozen", xSplit: 0, ySplit: detailHeaderRow }];
  sheet.columns = [
    { width: 15 },
    { width: 17 },
    { width: 22 },
    { width: 60 },
    { width: 19 },
  ];
  for (let rowNumber = detailHeaderRow + 1; rowNumber <= sheet.rowCount; rowNumber += 1) {
    sheet.getCell(rowNumber, 5).numFmt = '"Rp" #,##0';
  }

  const buffer = await workbook.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `laporan-arus-kas-${label.toLocaleLowerCase("id-ID").replace(/\s+/g, "-")}.xlsx`,
  );
}

function exportCashPdf(summary: CashSummary, label: string) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("KKG PJOK DENPASAR TIMUR", 14, 15);
  doc.setFontSize(11);
  doc.text("Laporan Arus Kas", 14, 23);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Periode: ${label}`, 14, 29);

  autoTable(doc, {
    head: [["Ringkasan", "Nominal"]],
    body: [
      ["Saldo Awal", formatCurrency(summary.openingBalance)],
      ["Total Pemasukan", formatCurrency(summary.totalIncome)],
      ["Total Pengeluaran", formatCurrency(summary.totalExpense)],
      ["Saldo Akhir", formatCurrency(summary.closingBalance)],
    ],
    startY: 34,
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: [15, 41, 74] },
    columnStyles: { 1: { halign: "right", cellWidth: 42 } },
  });
  autoTable(doc, {
    head: [["Tanggal", "Arus", "Kategori", "Keterangan", "Nominal"]],
    body: summary.transactions.map((transaction) => [
      new Date(`${transaction.transaction_date}T00:00:00`).toLocaleDateString(
        "id-ID",
      ),
      transaction.type === "INCOME" ? "Pemasukan" : "Pengeluaran",
      transaction.category,
      [
        transaction.title,
        transaction.description?.trim(),
      ].filter(Boolean).join(" - "),
      formatCurrency(transaction.amount),
    ]),
    startY: 79,
    styles: { fontSize: 7, cellPadding: 1.7, overflow: "linebreak" },
    headStyles: { fillColor: [15, 41, 74] },
    columnStyles: {
      0: { cellWidth: 25 },
      1: { cellWidth: 24 },
      2: { cellWidth: 31 },
      4: { cellWidth: 30, halign: "right" },
    },
  });
  doc.save(
    `laporan-arus-kas-${label.toLocaleLowerCase("id-ID").replace(/\s+/g, "-")}.pdf`,
  );
}

function ExportButton({
  format,
  busy,
  disabled,
  onClick,
}: {
  format: FileFormat;
  busy: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = format === "xlsx" ? FileSpreadsheet : FileText;
  return (
    <button
      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-brand-navy transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {busy ? (
        <Download aria-hidden="true" className="animate-bounce" size={16} />
      ) : (
        <Icon aria-hidden="true" size={16} />
      )}
      {busy ? "Menyiapkan..." : format.toUpperCase()}
    </button>
  );
}

export function ReportsExporter() {
  const isConfigured = Boolean(getSupabasePublicConfig());
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [period, setPeriod] = useState<"YEAR" | "MONTH">("YEAR");
  const [exporting, setExporting] = useState<string | null>(null);
  const [error, setError] = useState(
    isConfigured ? "" : getSupabaseConfigErrorMessage(),
  );

  const yearOptions = Array.from(
    { length: 7 },
    (_, index) => Math.max(now.getFullYear(), 2026) - index,
  );

  async function handleExport(report: ReportType, format: FileFormat) {
    const key = `${report}-${format}`;
    setExporting(key);
    setError("");

    const client = createClient();
    if (!client) {
      setError(getSupabaseConfigErrorMessage());
      setExporting(null);
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60_000);
    try {
      if (report === "matrix") {
        const [members, payments] = await Promise.all([
          loadMembers(client, controller.signal),
          loadPayments(client, year, controller.signal),
        ]);
        if (format === "xlsx") {
          await exportMatrixXlsx(members, payments, year);
        } else {
          exportMatrixPdf(members, payments, year);
        }
      } else {
        const transactions = await loadTransactions(client, controller.signal);
        const summary = getCashSummary(transactions, year, period, month);
        const label = getPeriod(year, period, month).label;
        if (format === "xlsx") {
          await exportCashXlsx(summary, label);
        } else {
          exportCashPdf(summary, label);
        }
      }
    } catch (exportError) {
      setError(
        controller.signal.aborted
          ? "Menyiapkan laporan melebihi batas waktu 60 detik."
          : `Export laporan gagal: ${getErrorMessage(exportError)}`,
      );
    } finally {
      clearTimeout(timeout);
      setExporting(null);
    }
  }

  function reportButtons(report: ReportType) {
    return (["xlsx", "pdf"] as const).map((format) => {
      const key = `${report}-${format}`;
      return (
        <ExportButton
          busy={exporting === key}
          disabled={!isConfigured || exporting !== null}
          format={format}
          key={key}
          onClick={() => void handleExport(report, format)}
        />
      );
    });
  }

  return (
    <section className="rounded-2xl border border-border bg-white p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-bold text-text-primary">
          Export Laporan LPJ
        </h2>
        <p className="mt-1 text-sm leading-6 text-text-secondary">
          Unduh laporan tahunan untuk arsip, atau pilih periode bulanan untuk
          rekap arus kas.
        </p>
      </div>

      {error ? (
        <div
          className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="alert"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 shrink-0" size={18} />
          <p className="break-words">{error}</p>
        </div>
      ) : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-border p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <label className="block text-sm font-semibold text-text-secondary">
              Rekap Matriks Iuran Tahunan
              <select
                aria-label="Tahun rekap matriks iuran"
                className="mt-2 min-h-11 w-full max-w-full rounded-lg border border-border bg-white px-3 text-sm text-text-primary sm:w-auto"
                onChange={(event) => setYear(Number(event.target.value))}
                value={year}
              >
                {yearOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap gap-2">{reportButtons("matrix")}</div>
          </div>
        </section>

        <section className="rounded-xl border border-border p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-text-secondary">
              Periode Laporan Arus Kas
              <select
                aria-label="Jenis periode laporan arus kas"
                className="mt-2 min-h-11 w-full max-w-full rounded-lg border border-border bg-white px-3 text-sm text-text-primary"
                onChange={(event) =>
                  setPeriod(event.target.value as "YEAR" | "MONTH")
                }
                value={period}
              >
                <option value="YEAR">Tahunan</option>
                <option value="MONTH">Bulanan</option>
              </select>
            </label>
            <label className="block text-sm font-semibold text-text-secondary">
              Tahun
              <select
                aria-label="Tahun laporan arus kas"
                className="mt-2 min-h-11 w-full max-w-full rounded-lg border border-border bg-white px-3 text-sm text-text-primary"
                onChange={(event) => setYear(Number(event.target.value))}
                value={year}
              >
                {yearOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            {period === "MONTH" ? (
              <label className="block text-sm font-semibold text-text-secondary sm:col-span-2">
                Bulan
                <select
                  aria-label="Bulan laporan arus kas"
                  className="mt-2 min-h-11 w-full max-w-full rounded-lg border border-border bg-white px-3 text-sm text-text-primary"
                  onChange={(event) => setMonth(Number(event.target.value))}
                  value={month}
                >
                  {monthNames.map((name, index) => (
                    <option key={name} value={index + 1}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              {reportButtons("cash")}
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}
