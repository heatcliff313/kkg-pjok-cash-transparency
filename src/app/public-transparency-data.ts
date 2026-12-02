import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { getSupabaseConfigErrorMessage, getSupabasePublicConfig } from "../../utils/supabase/config";
import type { PublicTransparencyInitialData } from "./public-transparency-view";

const emptyData = (year: number, errorMessage: string): PublicTransparencyInitialData => ({
  year,
  members: [],
  payments: [],
  transactions: [],
  allTimeBalance: 0,
  settings: null,
  errorMessage,
});

const getCachedTransparencyData = unstable_cache(
  async (year: number): Promise<PublicTransparencyInitialData> => {
    const config = getSupabasePublicConfig();
    if (!config) throw new Error(getSupabaseConfigErrorMessage());

    const supabase = createSupabaseClient(config.url, config.publicKey, {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
      },
    });
    const [
      settingsResult,
      membersResult,
      paymentsResult,
      transactionsResult,
      allTransactionsResult,
    ] = await Promise.all([
      supabase
        .from("settings")
        .select("organization_name, monthly_fee_amount")
        .eq("id", 1)
        .maybeSingle(),
      supabase
        .from("members")
        .select("id, full_name, school_name, status")
        .order("full_name"),
      supabase
        .from("dues_payments")
        .select("member_id, year, month, amount_paid")
        .eq("year", year),
      supabase
        .from("transactions")
        .select(
          "id, type, category, title, description, amount, transaction_date, proof_image_url",
        )
        .gte("transaction_date", `${year}-01-01`)
        .lte("transaction_date", `${year}-12-31`)
        .order("transaction_date", { ascending: false }),
      supabase
        .from("transactions")
        .select("type, amount"),
    ]);

    const queryErrors = [
      ["pengaturan", settingsResult.error],
      ["anggota", membersResult.error],
      ["pembayaran iuran", paymentsResult.error],
      ["transaksi kas", transactionsResult.error],
      ["saldo sepanjang waktu", allTransactionsResult.error],
    ].filter(([, error]) => error);

    if (queryErrors.length > 0) {
      const details = queryErrors
        .map(([source, error]) => {
          const message =
            error instanceof Error ? error.message : "Terjadi kesalahan.";
          return `${source}: ${message}`;
        })
        .join("; ");
      throw new Error(`Data transparansi tidak dapat dimuat. ${details}`);
    }

    return {
      year,
      members: membersResult.data ?? [],
      payments: paymentsResult.data ?? [],
      transactions: transactionsResult.data ?? [],
      allTimeBalance: (allTransactionsResult.data ?? []).reduce(
        (balance, transaction) =>
          balance +
          (transaction.type === "INCOME"
            ? transaction.amount
            : -transaction.amount),
        0,
      ),
      settings: settingsResult.data,
      errorMessage: "",
    };
  },
  ["public-transparency-data-v1"],
  { revalidate: 60 },
);

export async function getInitialTransparencyData(year: number) {
  try {
    return await getCachedTransparencyData(year);
  } catch (error) {
    return emptyData(
      year,
      error instanceof Error
        ? error.message
        : "Data transparansi tidak dapat dimuat: terjadi kesalahan.",
    );
  }
}
