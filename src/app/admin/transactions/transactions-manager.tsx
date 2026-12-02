"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CircleAlert,
  FileImage,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { createClient } from "../../../../utils/supabase/client";
import {
  getSupabaseConfigErrorMessage,
  getSupabasePublicConfig,
} from "../../../../utils/supabase/config";
import { compressProofImage } from "../../../../utils/compress-proof-image";

type TransactionType = "INCOME" | "EXPENSE";
type TransactionCategory = "OTHER_INCOME" | "ACTIVITY_EXPENSE";

type CashTransaction = {
  id: string;
  type: TransactionType;
  category: TransactionCategory;
  title: string;
  description: string | null;
  amount: number;
  transaction_date: string;
  proof_image_url: string | null;
  created_at: string;
};

type Draft = {
  type: TransactionType;
  title: string;
  transaction_date: string;
  amount: string;
  description: string;
};

type SupabaseClient = NonNullable<ReturnType<typeof createClient>>;

const bucketName = "transaction-proofs";
const currencyFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function emptyDraft(): Draft {
  return {
    type: "EXPENSE",
    title: "",
    transaction_date: new Date().toISOString().slice(0, 10),
    amount: "",
    description: "",
  };
}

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

function errorText(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error
  ) {
    return String(error.message);
  }
  return error instanceof Error ? error.message : "Terjadi kesalahan.";
}

async function fetchTransactions(client: SupabaseClient) {
  const { data, error } = await client
    .from("transactions")
    .select(
      "id, type, category, title, description, amount, transaction_date, proof_image_url, created_at",
    )
    .in("category", ["OTHER_INCOME", "ACTIVITY_EXPENSE"])
    .order("transaction_date", { ascending: false });

  if (error) throw error;
  return (data ?? []) as CashTransaction[];
}

function storagePathFromPublicUrl(publicUrl: string) {
  try {
    const path = new URL(publicUrl).pathname;
    const prefix = `/storage/v1/object/public/${bucketName}/`;
    const prefixIndex = path.indexOf(prefix);
    if (prefixIndex < 0) return null;
    return decodeURIComponent(path.slice(prefixIndex + prefix.length));
  } catch {
    return null;
  }
}

async function uploadProof(client: SupabaseClient, file: File) {
  const compressedFile = await compressProofImage(file);
  const path = `transactions/${crypto.randomUUID()}.webp`;
  const { error } = await client.storage.from(bucketName).upload(path, compressedFile, {
    contentType: compressedFile.type,
    cacheControl: "3600",
    upsert: false,
  });

  if (error) throw error;

  return {
    path,
    publicUrl: client.storage.from(bucketName).getPublicUrl(path).data.publicUrl,
    fileSize: compressedFile.size,
  };
}

export function TransactionsManager() {
  const isConfigured = Boolean(getSupabasePublicConfig());
  const [transactions, setTransactions] = useState<CashTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(isConfigured);
  const [loadError, setLoadError] = useState(
    isConfigured ? "" : getSupabaseConfigErrorMessage(),
  );
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editing, setEditing] = useState<CashTransaction | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const client = createClient();
    if (!client) return;

    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);

    async function load(
      client: NonNullable<ReturnType<typeof createClient>>,
    ) {
      try {
        const { data, error } = await client
          .from("transactions")
          .select(
            "id, type, category, title, description, amount, transaction_date, proof_image_url, created_at",
          )
          .in("category", ["OTHER_INCOME", "ACTIVITY_EXPENSE"])
          .order("transaction_date", { ascending: false })
          .abortSignal(controller.signal);
        if (error) throw error;
        if (!active) return;

        setLoadError("");
        setTransactions((data ?? []) as CashTransaction[]);
      } catch (error) {
        if (!active) return;
        setLoadError(
          controller.signal.aborted
            ? "Permintaan transaksi melebihi batas waktu 20 detik."
            : `Data transaksi gagal dimuat: ${errorText(error)}`,
        );
      } finally {
        clearTimeout(timeout);
        if (active) setIsLoading(false);
      }
    }

    void load(client);
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [retryCount]);

  const currentYearTransactions = useMemo(
    () =>
      transactions.filter(
        (transaction) =>
          new Date(`${transaction.transaction_date}T00:00:00`).getFullYear() ===
          new Date().getFullYear(),
      ),
    [transactions],
  );

  function startEditing(transaction: CashTransaction) {
    setEditing(transaction);
    setIsFormOpen(true);
    setDraft({
      type: transaction.type,
      title: transaction.title,
      transaction_date: transaction.transaction_date,
      amount: String(transaction.amount),
      description: transaction.description ?? "",
    });
    setSelectedFile(null);
    setFileInputKey((key) => key + 1);
    setActionError("");
    setNotice("");
  }

  function resetForm() {
    setEditing(null);
    setIsFormOpen(false);
    setDraft(emptyDraft());
    setSelectedFile(null);
    setFileInputKey((key) => key + 1);
    setActionError("");
  }

  async function saveTransaction(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = createClient();
    if (!client) {
      setActionError(getSupabaseConfigErrorMessage());
      return;
    }

    const amount = Number(draft.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      setActionError("Jumlah transaksi harus berupa angka bulat lebih besar dari 0.");
      return;
    }

    setIsSaving(true);
    setActionError("");
    setNotice(selectedFile ? "Foto sedang dikompres dan diunggah..." : "");
    let uploadedPath: string | null = null;
    let transactionSaved = false;

    try {
      let proofImageUrl = editing?.proof_image_url ?? null;
      if (selectedFile) {
        const upload = await uploadProof(client, selectedFile);
        uploadedPath = upload.path;
        proofImageUrl = upload.publicUrl;
      }

      const payload = {
        type: draft.type,
        category:
          draft.type === "INCOME"
            ? ("OTHER_INCOME" as const)
            : ("ACTIVITY_EXPENSE" as const),
        title: draft.title.trim(),
        description: draft.description.trim() || null,
        amount,
        transaction_date: draft.transaction_date,
        proof_image_url: proofImageUrl,
      };

      const saveResult = editing
        ? await client
            .from("transactions")
            .update(payload)
            .eq("id", editing.id)
        : await client.from("transactions").insert(payload);
      if (saveResult.error) throw saveResult.error;
      transactionSaved = true;

      let cleanupWarning = "";
      if (uploadedPath && editing?.proof_image_url) {
        const oldPath = storagePathFromPublicUrl(editing.proof_image_url);
        if (oldPath) {
          const { error } = await client.storage
            .from(bucketName)
            .remove([oldPath]);
          if (error) {
            cleanupWarning = `Transaksi tersimpan, tetapi bukti lama gagal dihapus: ${error.message}`;
          }
        } else {
          cleanupWarning =
            "Transaksi tersimpan, tetapi alamat bukti lama tidak dikenali sehingga file lama perlu dihapus manual.";
        }
      }

      const rows = await fetchTransactions(client);
      setTransactions(rows);
      setLoadError("");
      setNotice(
        cleanupWarning ||
          `Transaksi berhasil ${editing ? "diperbarui" : "ditambahkan"}${
            selectedFile ? " dan foto bukti dikompres sebelum diunggah." : "."
          }`,
      );
      resetForm();
    } catch (error) {
      let message = errorText(error);
      if (uploadedPath && !transactionSaved) {
        const { error: cleanupError } = await client.storage
          .from(bucketName)
          .remove([uploadedPath]);
        if (cleanupError) {
          message += ` File unggahan sementara juga gagal dibersihkan: ${cleanupError.message}`;
        }
      }
      setActionError(
        transactionSaved
          ? `Transaksi tersimpan, tetapi daftar gagal diperbarui: ${message}`
          : `Transaksi gagal disimpan: ${message}`,
      );
      setNotice("");
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteTransaction(transaction: CashTransaction) {
    if (!window.confirm(`Hapus transaksi "${transaction.title}"?`)) return;
    const client = createClient();
    if (!client) {
      setActionError(getSupabaseConfigErrorMessage());
      return;
    }

    setDeletingId(transaction.id);
    setActionError("");
    setNotice("");
    let proofDeleted = false;

    try {
      if (transaction.proof_image_url) {
        const path = storagePathFromPublicUrl(transaction.proof_image_url);
        if (!path) {
          throw new Error(
            "Alamat foto bukti tidak dikenali; transaksi tidak dihapus agar file tidak tertinggal.",
          );
        }
        const { error } = await client.storage.from(bucketName).remove([path]);
        if (error) throw error;
        proofDeleted = true;
      }

      const { error } = await client
        .from("transactions")
        .delete()
        .eq("id", transaction.id);
      if (error) {
        throw new Error(
          proofDeleted
            ? `Foto bukti sudah dihapus, tetapi transaksi gagal dihapus: ${error.message}`
            : error.message,
        );
      }

      setTransactions((current) =>
        current.filter((item) => item.id !== transaction.id),
      );
      setNotice("Transaksi dan foto buktinya berhasil dihapus.");
      if (editing?.id === transaction.id) resetForm();
    } catch (error) {
      setActionError(`Penghapusan gagal: ${errorText(error)}`);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-brand-navy">Area Pengurus</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-text-primary">
            Manajemen Transaksi Kas
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            Kelola pemasukan lainnya dan pengeluaran kegiatan beserta bukti.
          </p>
        </div>
        <button
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-navy px-4 text-sm font-semibold text-white transition hover:bg-brand-hover sm:w-auto"
          onClick={() => {
            resetForm();
            setNotice("");
            setIsFormOpen(true);
          }}
          type="button"
        >
          <Plus aria-hidden="true" size={17} />
          Tambah Transaksi
        </button>
      </header>

      {loadError ? (
        <div
          className="mt-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="alert"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 shrink-0" size={18} />
          <p className="flex-1">{loadError}</p>
          {isConfigured ? (
            <button
              className="rounded-lg border border-amber-300 px-3 py-2 font-semibold"
              onClick={() => {
                setIsLoading(true);
                setRetryCount((count) => count + 1);
              }}
              type="button"
            >
              Coba lagi
            </button>
          ) : null}
        </div>
      ) : null}
      {actionError && !isFormOpen ? (
        <p
          className="mt-4 rounded-lg border border-expense-icon/20 bg-expense-badge p-3 text-sm text-expense-text"
          role="alert"
        >
          {actionError}
        </p>
      ) : null}
      {notice && !isFormOpen ? (
        <p
          className="mt-4 rounded-lg border border-income-icon/20 bg-income-badge p-3 text-sm text-income-text"
          role="status"
        >
          {notice}
        </p>
      ) : null}

      <section className="mt-8">
        {isFormOpen ? (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
            onClick={(event) => {
              if (event.target === event.currentTarget && !isSaving) resetForm();
            }}
            role="presentation"
          >
            <section
              aria-labelledby="transaction-form-title"
              aria-modal="true"
              className="mx-auto max-h-[90dvh] w-[92%] max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
              role="dialog"
            >
              <form onSubmit={saveTransaction}>
            <div className="flex items-center justify-between gap-3">
              <h2
                className="text-lg font-bold text-text-primary"
                id="transaction-form-title"
              >
              {editing ? "Edit Transaksi" : "Tambah Transaksi Baru"}
            </h2>
            <button
              aria-label="Tutup form transaksi"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-text-secondary transition hover:bg-slate-100"
              disabled={isSaving}
              onClick={resetForm}
              type="button"
            >
              <X aria-hidden="true" size={18} />
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {actionError ? (
              <p
                className="rounded-lg border border-expense-icon/20 bg-expense-badge p-3 text-sm text-expense-text"
                role="alert"
              >
                {actionError}
              </p>
            ) : null}
            {notice && isFormOpen ? (
              <p
                className="rounded-lg border border-income-icon/20 bg-income-badge p-3 text-sm text-income-text"
                role="status"
              >
                {notice}
              </p>
            ) : null}
            <div>
              <p
                className="text-sm font-medium text-text-primary"
                id="transaction-type-label"
              >
              Jenis Transaksi
              </p>
              <div
                aria-labelledby="transaction-type-label"
                className="mt-1.5 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1"
                role="group"
              >
                <button
                  aria-pressed={draft.type === "EXPENSE"}
                  className={`min-h-11 rounded-lg px-2 py-2 text-sm transition ${
                    draft.type === "EXPENSE"
                      ? "bg-white font-semibold text-rose-700 shadow-sm"
                      : "text-text-secondary hover:text-rose-700"
                  }`}
                  onClick={() =>
                    setDraft((current) => ({ ...current, type: "EXPENSE" }))
                  }
                  type="button"
                >
                  Pengeluaran Kegiatan
                </button>
                <button
                  aria-pressed={draft.type === "INCOME"}
                  className={`min-h-11 rounded-lg px-2 py-2 text-sm transition ${
                    draft.type === "INCOME"
                      ? "bg-white font-semibold text-emerald-700 shadow-sm"
                      : "text-text-secondary hover:text-emerald-700"
                  }`}
                  onClick={() =>
                    setDraft((current) => ({ ...current, type: "INCOME" }))
                  }
                  type="button"
                >
                  Pemasukan Lainnya
                </button>
              </div>
            </div>

            <label className="block text-sm font-medium text-text-primary">
              Judul
              <input
                className="mt-1.5 min-h-11 w-full rounded-lg border border-border px-3"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, title: event.target.value }))
                }
                required
                value={draft.title}
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-text-primary">
                Tanggal
                <input
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-border px-3"
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      transaction_date: event.target.value,
                    }))
                  }
                  required
                  type="date"
                  value={draft.transaction_date}
                />
              </label>
              <label className="block text-sm font-medium text-text-primary">
                Jumlah (Rp)
                <input
                  className="currency mt-1.5 min-h-11 w-full rounded-lg border border-border px-3"
                  min="1"
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, amount: event.target.value }))
                  }
                  required
                  step="1"
                  type="number"
                  value={draft.amount}
                />
              </label>
            </div>

            <label className="block text-sm font-medium text-text-primary">
              Deskripsi
              <textarea
                className="mt-1.5 min-h-24 w-full rounded-lg border border-border px-3 py-2"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                rows={3}
                value={draft.description}
              />
            </label>

            <label className="block text-sm font-medium text-text-primary">
              Foto Bukti (JPG, PNG, WEBP)
              <span className="mt-1.5 flex min-h-11 items-center gap-2 rounded-lg border border-dashed border-border px-3 text-sm font-normal text-text-secondary">
                <Upload aria-hidden="true" size={17} />
                <input
                  accept="image/jpeg,image/png,image/webp"
                  className="min-w-0 flex-1 text-xs"
                  key={fileInputKey}
                  onChange={(event) =>
                    setSelectedFile(event.target.files?.[0] ?? null)
                  }
                  type="file"
                />
              </span>
              <span className="mt-1 block text-xs font-normal text-text-secondary">
                Maksimal lebar 1200 px, dikompres ke WEBP di bawah 300 KB.
              </span>
            </label>

            {selectedFile ? (
              <p className="text-xs text-text-secondary">
                Foto dipilih: {selectedFile.name} (
                {Math.ceil(selectedFile.size / 1024)} KB sebelum kompresi)
              </p>
            ) : null}

            {editing?.proof_image_url ? (
              <div>
                <p className="mb-2 text-sm font-medium text-text-primary">
                  Foto bukti saat ini
                </p>
                <a
                  className="block overflow-hidden rounded-lg border border-border bg-slate-50"
                  href={editing.proof_image_url}
                  rel="noreferrer"
                  target="_blank"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    alt="Pratinjau foto bukti transaksi saat ini"
                    className="max-h-52 w-full object-contain"
                    loading="lazy"
                    src={editing.proof_image_url}
                  />
                </a>
              </div>
            ) : null}

            <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
              <button
                className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border px-4 text-sm font-semibold text-text-secondary transition hover:bg-slate-50 disabled:opacity-60 sm:w-auto"
                disabled={isSaving}
                onClick={resetForm}
                type="button"
              >
                Batal
              </button>
              <button
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-navy px-4 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                disabled={isSaving || !isConfigured}
                type="submit"
              >
                {isSaving ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="animate-spin"
                    size={17}
                  />
                ) : editing ? null : (
                  <Plus aria-hidden="true" size={17} />
                )}
                {isSaving
                  ? selectedFile
                    ? "Mengompres dan menyimpan..."
                    : "Menyimpan..."
                  : editing
                    ? "Simpan Perubahan"
                    : "Simpan Transaksi"}
              </button>
            </div>
          </div>
              </form>
            </section>
          </div>
        ) : null}

        <section>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-text-primary">
                Daftar Transaksi
              </h2>
              <p className="mt-1 text-xs text-text-secondary">
                {currentYearTransactions.length} transaksi pada tahun ini
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="rounded-xl border border-border bg-white px-4 py-12 text-center text-sm text-text-secondary">
              <LoaderCircle
                aria-hidden="true"
                className="mx-auto mb-2 animate-spin"
                size={20}
              />
              Memuat transaksi...
            </div>
          ) : transactions.length === 0 && !loadError ? (
            <div className="rounded-xl border border-border bg-white px-4 py-12 text-center text-sm text-text-secondary">
              Belum ada pemasukan lainnya atau pengeluaran kegiatan.
            </div>
          ) : (
            <div className="space-y-3">
              {transactions.map((transaction) => (
                <article
                  className="rounded-xl border border-border bg-white p-4 shadow-sm"
                  key={transaction.id}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-text-primary">
                          {transaction.title}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            transaction.type === "INCOME"
                              ? "bg-income-badge text-income-text"
                              : "bg-expense-badge text-expense-text"
                          }`}
                        >
                          {transaction.type === "INCOME"
                            ? "Pemasukan"
                            : "Pengeluaran"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-text-secondary">
                        {formatDate(transaction.transaction_date)}
                      </p>
                      {transaction.description ? (
                        <p className="mt-2 whitespace-pre-wrap text-sm text-text-secondary">
                          {transaction.description}
                        </p>
                      ) : null}
                      {transaction.proof_image_url ? (
                        <a
                          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-navy underline"
                          href={transaction.proof_image_url}
                          rel="noreferrer"
                          target="_blank"
                        >
                          <FileImage aria-hidden="true" size={15} />
                          Lihat bukti
                        </a>
                      ) : null}
                    </div>
                    <p
                      className={`currency whitespace-nowrap font-bold ${
                        transaction.type === "INCOME"
                          ? "text-income-text"
                          : "text-expense-text"
                      }`}
                    >
                      {transaction.type === "INCOME" ? "+" : "-"}{" "}
                      {formatCurrency(transaction.amount)}
                    </p>
                  </div>
                  <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
                    <button
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-brand-navy hover:bg-slate-100"
                      onClick={() => startEditing(transaction)}
                      type="button"
                    >
                      <Pencil aria-hidden="true" size={14} />
                      Edit
                    </button>
                    <button
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-expense-text hover:bg-expense-badge disabled:opacity-60"
                      disabled={deletingId !== null}
                      onClick={() => void deleteTransaction(transaction)}
                      type="button"
                    >
                      {deletingId === transaction.id ? (
                        <LoaderCircle
                          aria-hidden="true"
                          className="animate-spin"
                          size={14}
                        />
                      ) : (
                        <Trash2 aria-hidden="true" size={14} />
                      )}
                      Hapus
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
