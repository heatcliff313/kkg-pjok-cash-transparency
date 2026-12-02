"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CircleAlert,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { createClient } from "../../../../utils/supabase/client";
import {
  getSupabaseConfigErrorMessage,
  getSupabasePublicConfig,
} from "../../../../utils/supabase/config";

type MemberStatus = "ACTIVE" | "INACTIVE";
type Member = {
  id: string;
  full_name: string;
  school_name: string;
  status: MemberStatus;
  joined_year: number;
  created_at: string;
};

type Draft = {
  full_name: string;
  school_name: string;
  status: MemberStatus;
  joined_year: string;
};

type SupabaseClient = NonNullable<ReturnType<typeof createClient>>;
const PAYMENT_PAGE_SIZE = 1000;

function emptyDraft(): Draft {
  return {
    full_name: "",
    school_name: "",
    status: "ACTIVE",
    joined_year: String(new Date().getFullYear()),
  };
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

async function fetchMembersWithPaymentHistory(
  client: SupabaseClient,
  signal: AbortSignal,
) {
  const memberIds = new Set<string>();
  let offset = 0;

  while (true) {
    const { data, error, count } = await client
      .from("dues_payments")
      .select("member_id", { count: "exact" })
      .range(offset, offset + PAYMENT_PAGE_SIZE - 1)
      .abortSignal(signal);
    if (error) throw error;

    const rows = data ?? [];
    rows.forEach((payment) => memberIds.add(payment.member_id));
    if (
      rows.length === 0 ||
      (count !== null && offset + rows.length >= count) ||
      (count === null && rows.length < PAYMENT_PAGE_SIZE)
    ) {
      break;
    }
    offset += rows.length;
  }

  return memberIds;
}

export function MembersManager() {
  const isConfigured = Boolean(getSupabasePublicConfig());
  const [members, setMembers] = useState<Member[]>([]);
  const [membersWithPayments, setMembersWithPayments] = useState<Set<string>>(
    () => new Set(),
  );
  const [isLoading, setIsLoading] = useState(isConfigured);
  const [loadError, setLoadError] = useState(
    isConfigured ? "" : getSupabaseConfigErrorMessage(),
  );
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const currentYear = new Date().getFullYear();
  const joinedYearOptions = useMemo(() => {
    const years = Array.from({ length: 17 }, (_, index) => currentYear + 1 - index);
    const selectedYear = Number(draft.joined_year);
    if (
      draft.joined_year.trim() &&
      Number.isInteger(selectedYear) &&
      !years.includes(selectedYear)
    ) {
      years.push(selectedYear);
    }
    return years.sort((first, second) => second - first);
  }, [currentYear, draft.joined_year]);

  useEffect(() => {
    const client = createClient();
    if (!client) return;

    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);

    async function loadMembers(
      client: NonNullable<ReturnType<typeof createClient>>,
    ) {
      try {
        const [membersResult, paymentsResult] = await Promise.all([
          client
            .from("members")
            .select("id, full_name, school_name, status, joined_year, created_at")
            .order("full_name")
            .abortSignal(controller.signal),
          fetchMembersWithPaymentHistory(client, controller.signal),
        ]);
        if (membersResult.error) throw membersResult.error;
        if (!active) return;

        setMembers((membersResult.data ?? []) as Member[]);
        setMembersWithPayments(paymentsResult);
        setLoadError("");
      } catch (error) {
        if (!active) return;
        setLoadError(
          controller.signal.aborted
            ? "Permintaan data anggota melebihi batas waktu 20 detik."
            : `Data anggota gagal dimuat: ${errorText(error)}`,
        );
      } finally {
        clearTimeout(timeout);
        if (active) setIsLoading(false);
      }
    }

    void loadMembers(client);
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [reloadKey]);

  const visibleMembers = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase("id-ID");
    return members.filter(
      (member) =>
        !normalized ||
        member.full_name.toLocaleLowerCase("id-ID").includes(normalized) ||
        member.school_name.toLocaleLowerCase("id-ID").includes(normalized),
    );
  }, [members, search]);

  function resetForm() {
    setDraft(emptyDraft());
    setEditingId(null);
    setIsFormOpen(false);
  }

  function startEditing(member: Member) {
    setEditingId(member.id);
    setDraft({
      full_name: member.full_name,
      school_name: member.school_name,
      status: member.status,
      joined_year: String(member.joined_year),
    });
    setActionError("");
    setNotice("");
    setIsFormOpen(true);
  }

  async function saveMember(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = createClient();
    if (!client) {
      setActionError(getSupabaseConfigErrorMessage());
      return;
    }

    const joinedYear = Number(draft.joined_year);
    if (!Number.isInteger(joinedYear) || joinedYear < 1900 || joinedYear > 9999) {
      setActionError("Tahun bergabung harus berupa tahun yang valid.");
      return;
    }

    setSaving(true);
    setActionError("");
    setNotice("");
    try {
      const payload = {
        full_name: draft.full_name.trim(),
        school_name: draft.school_name.trim(),
        status: draft.status,
        joined_year: joinedYear,
      };
      const result = editingId
        ? await client.from("members").update(payload).eq("id", editingId)
        : await client.from("members").insert(payload);
      if (result.error) throw result.error;

      setNotice(editingId ? "Data anggota berhasil diperbarui." : "Anggota berhasil ditambahkan.");
      resetForm();
      setIsLoading(true);
      setReloadKey((key) => key + 1);
    } catch (error) {
      setActionError(`Data anggota gagal disimpan: ${errorText(error)}`);
    } finally {
      setSaving(false);
    }
  }

  async function deleteMember(member: Member) {
    if (membersWithPayments.has(member.id)) return;
    if (!window.confirm(`Hapus permanen anggota "${member.full_name}"?`)) return;

    const client = createClient();
    if (!client) {
      setActionError(getSupabaseConfigErrorMessage());
      return;
    }

    setBusyMemberId(member.id);
    setActionError("");
    setNotice("");
    try {
      const { error } = await client
        .from("members")
        .delete()
        .eq("id", member.id);
      if (error) throw error;

      setMembers((current) => current.filter((item) => item.id !== member.id));
      setNotice("Anggota berhasil dihapus permanen.");
      if (editingId === member.id) resetForm();
    } catch (error) {
      setActionError(`Anggota gagal dihapus: ${errorText(error)}`);
    } finally {
      setBusyMemberId(null);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-brand-navy">Area Pengurus</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-text-primary">
            Data Anggota
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            Tambah, perbarui, dan nonaktifkan anggota KKG PJOK.
          </p>
        </div>
        <button
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 self-stretch rounded-lg bg-brand-navy px-4 text-sm font-semibold text-white hover:bg-brand-hover sm:w-auto sm:self-auto"
          onClick={() => {
            resetForm();
            setNotice("");
            setActionError("");
            setIsFormOpen(true);
          }}
          type="button"
        >
          <Plus aria-hidden="true" size={17} />
          Tambah Anggota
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
                setReloadKey((key) => key + 1);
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
      {notice ? (
        <p
          className="mt-4 rounded-lg border border-income-icon/20 bg-income-badge p-3 text-sm text-income-text"
          role="status"
        >
          {notice}
        </p>
      ) : null}

      <section className="mt-8">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-bold text-text-primary">
            Daftar Anggota ({members.length})
          </h2>
          <label className="relative block w-full sm:max-w-xs">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={17}
            />
            <input
              aria-label="Cari anggota"
              className="min-h-10 w-full rounded-lg border border-border bg-white pl-10 pr-3 text-sm"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari nama atau sekolah"
              type="search"
              value={search}
            />
          </label>
        </div>

        {isLoading ? (
          <div className="rounded-xl border border-border bg-white px-4 py-12 text-center text-sm text-text-secondary">
            <LoaderCircle
              aria-hidden="true"
              className="mx-auto mb-2 animate-spin"
              size={20}
            />
            Memuat anggota...
          </div>
        ) : visibleMembers.length === 0 ? (
          <p className="rounded-xl border border-border bg-white px-4 py-10 text-center text-sm text-text-secondary">
            {search
              ? "Tidak ada anggota yang cocok."
              : "Belum ada data anggota."}
          </p>
        ) : (
          <div className="space-y-3">
            {visibleMembers.map((member) => {
              const hasPayments = membersWithPayments.has(member.id);
              const busy = busyMemberId === member.id;
              return (
                <article
                  className="rounded-xl border border-border bg-white p-4 shadow-sm"
                  key={member.id}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words font-semibold text-text-primary">
                        {member.full_name}
                      </h3>
                      <p className="mt-1 break-words text-sm text-text-secondary">
                        {member.school_name}
                      </p>
                      <p className="mt-1 text-xs text-text-secondary">
                        Bergabung tahun {member.joined_year}
                      </p>
                      {hasPayments ? (
                        <p className="mt-2 text-xs font-medium text-text-secondary">
                          Memiliki riwayat pembayaran
                        </p>
                      ) : null}
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        member.status === "ACTIVE"
                          ? "bg-income-badge text-income-text"
                          : "bg-inactive-badge text-inactive-text"
                      }`}
                    >
                      {member.status === "ACTIVE" ? "Aktif" : "Non-Aktif"}
                    </span>
                  </div>
                  <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
                    <button
                      aria-label={`Edit ${member.full_name}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-brand-navy transition hover:bg-slate-50 disabled:opacity-60"
                      disabled={busy}
                      onClick={() => startEditing(member)}
                      type="button"
                    >
                      <Pencil aria-hidden="true" size={14} />
                      Edit
                    </button>
                    {!hasPayments ? (
                      <button
                        aria-label={`Hapus permanen ${member.full_name}`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-expense-icon/20 px-3 text-xs font-semibold text-expense-text transition hover:bg-expense-badge disabled:opacity-60"
                        disabled={busy}
                        onClick={() => void deleteMember(member)}
                        type="button"
                      >
                        {busy ? (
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
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {isFormOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget && !saving) resetForm();
          }}
          role="presentation"
        >
          <section
            aria-labelledby="member-form-title"
            aria-modal="true"
            className="mx-auto w-[92%] max-w-md rounded-2xl bg-white p-5 shadow-xl"
            role="dialog"
          >
            <h2
              className="text-lg font-bold text-text-primary"
              id="member-form-title"
            >
              {editingId ? "Edit Data Anggota" : "Tambah Anggota Baru"}
            </h2>
            <form className="mt-5 space-y-4" onSubmit={saveMember}>
              {actionError ? (
                <p
                  className="rounded-lg border border-expense-icon/20 bg-expense-badge p-3 text-sm text-expense-text"
                  role="alert"
                >
                  {actionError}
                </p>
              ) : null}
              <label className="block text-sm font-medium text-text-primary">
                Nama Lengkap
                <input
                  autoComplete="name"
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-border px-3"
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      full_name: event.target.value,
                    }))
                  }
                  required
                  value={draft.full_name}
                />
              </label>
              <label className="block text-sm font-medium text-text-primary">
                Asal Sekolah
                <input
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-border px-3"
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      school_name: event.target.value,
                    }))
                  }
                  required
                  value={draft.school_name}
                />
              </label>
              <label className="block text-sm font-medium text-text-primary">
                Tahun Bergabung
                <select
                  className="mt-1.5 min-h-11 w-full max-w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-slate-900"
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      joined_year: event.target.value,
                    }))
                  }
                  required
                  value={draft.joined_year}
                >
                  {joinedYearOptions.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-text-primary">
                Status
                <select
                  className="mt-1.5 min-h-11 w-full max-w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-slate-900"
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      status: event.target.value as MemberStatus,
                    }))
                  }
                  value={draft.status}
                >
                  <option value="ACTIVE">Aktif</option>
                  <option value="INACTIVE">Non-Aktif</option>
                </select>
              </label>
              <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
                <button
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border px-4 text-sm font-semibold text-text-secondary transition hover:bg-slate-50 sm:w-auto"
                  disabled={saving}
                  onClick={resetForm}
                  type="button"
                >
                  Batal
                </button>
                <button
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-navy px-4 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                  disabled={saving || !isConfigured}
                  type="submit"
                >
                  {saving ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="animate-spin"
                      size={17}
                    />
                  ) : null}
                  {saving
                    ? "Menyimpan..."
                    : editingId
                      ? "Simpan Perubahan"
                      : "Simpan Anggota"}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </main>
  );
}
