"use client";

import { useEffect, useState } from "react";
import { CircleAlert, LoaderCircle, Save } from "lucide-react";
import { createClient } from "../../../../utils/supabase/client";
import {
  getSupabaseConfigErrorMessage,
  getSupabasePublicConfig,
} from "../../../../utils/supabase/config";

function errorMessage(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error
  ) {
    return String(error.message);
  }
  return error instanceof Error ? error.message : "Terjadi kesalahan.";
}

export function SettingsManager() {
  const isConfigured = Boolean(getSupabasePublicConfig());
  const [amount, setAmount] = useState("");
  const [isLoading, setIsLoading] = useState(isConfigured);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(
    isConfigured ? "" : getSupabaseConfigErrorMessage(),
  );
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const client = createClient();
    if (!client) return;

    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);

    async function loadSettings(
      supabaseClient: NonNullable<ReturnType<typeof createClient>>,
    ) {
      try {
        const { data, error: queryError } = await supabaseClient
          .from("settings")
          .select("monthly_fee_amount")
          .eq("id", 1)
          .abortSignal(controller.signal)
          .maybeSingle();
        if (queryError) throw queryError;
        if (!data) throw new Error("Pengaturan nominal iuran belum tersedia.");
        if (active) {
          setAmount(String(data.monthly_fee_amount));
          setError("");
        }
      } catch (loadError) {
        if (!active) return;
        setError(
          controller.signal.aborted
            ? "Memuat pengaturan melebihi batas waktu 20 detik."
            : `Pengaturan iuran gagal dimuat: ${errorMessage(loadError)}`,
        );
      } finally {
        clearTimeout(timeout);
        if (active) setIsLoading(false);
      }
    }

    void loadSettings(client);
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const value = Number(amount);
    if (!Number.isSafeInteger(value) || value < 0 || value > 2_147_483_647) {
      setError("Masukkan nominal bulat antara Rp 0 dan Rp 2.147.483.647.");
      return;
    }

    const client = createClient();
    if (!client) {
      setError(getSupabaseConfigErrorMessage());
      return;
    }

    setIsSaving(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);
    try {
      const { error: updateError } = await client
        .from("settings")
        .update({
          monthly_fee_amount: value,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1)
        .abortSignal(controller.signal);
      if (updateError) throw updateError;

      setNotice(
        "Nominal tersimpan. Perubahan berlaku untuk pencatatan iuran baru; pembayaran lama tidak diubah.",
      );
    } catch (saveError) {
      setError(
        controller.signal.aborted
          ? "Menyimpan pengaturan melebihi batas waktu 20 detik."
          : `Pengaturan iuran gagal disimpan: ${errorMessage(saveError)}`,
      );
    } finally {
      clearTimeout(timeout);
      setIsSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-white p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-bold text-text-primary">
          Nominal Iuran Bulanan
        </h2>
        <p className="mt-1 text-sm leading-6 text-text-secondary">
          Nominal ini digunakan RPC saat Admin mencentang pembayaran iuran
          selanjutnya.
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
      {notice ? (
        <p
          className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
          role="status"
        >
          {notice}
        </p>
      ) : null}

      <form
        className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={saveSettings}
      >
        <label className="block w-full max-w-sm text-sm font-semibold text-text-secondary">
          Nominal (Rupiah)
          <input
            aria-label="Nominal iuran bulanan dalam Rupiah"
            className="mt-2 min-h-11 w-full rounded-lg border border-border bg-white px-3 text-base tabular-nums text-text-primary outline-none focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10"
            disabled={isLoading || isSaving}
            inputMode="numeric"
            min="0"
            onChange={(event) => setAmount(event.target.value)}
            required
            step="1000"
            type="number"
            value={amount}
          />
        </label>
        <button
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-navy px-4 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isLoading || isSaving || !isConfigured}
          type="submit"
        >
          {isLoading || isSaving ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" size={17} />
          ) : (
            <Save aria-hidden="true" size={17} />
          )}
          {isLoading ? "Memuat..." : isSaving ? "Menyimpan..." : "Simpan Nominal"}
        </button>
      </form>
    </section>
  );
}
