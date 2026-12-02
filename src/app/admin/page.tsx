import { createClient } from "../../../utils/supabase/server";
import { getSupabaseConfigErrorMessage } from "../../../utils/supabase/config";
import {
  PublicTransparencyView,
  type PublicTransparencyInitialData,
} from "../public-transparency-view";

type AdminPageProps = {
  searchParams: Promise<{ year?: string | string[] }>;
};

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Terjadi kesalahan.";
}

function getReportYear(value: string | string[] | undefined) {
  const rawYear = Array.isArray(value) ? value[0] : value;
  const year = Number(rawYear);
  return Number.isInteger(year) && year >= 1900 && year <= 9999
    ? year
    : new Date().getFullYear();
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const query = await searchParams;
  const year = getReportYear(query.year);
  const initialData: PublicTransparencyInitialData = {
    year,
    members: [],
    payments: [],
    transactions: [],
    allTimeBalance: 0,
    settings: null,
    errorMessage: "",
  };
  const supabase = await createClient();

  if (!supabase) {
    initialData.errorMessage = getSupabaseConfigErrorMessage();
  } else {
    try {
      const [transactionsResult, allTransactionsResult] = await Promise.all([
        supabase
          .from("transactions")
          .select(
            "id, type, category, title, description, amount, transaction_date, proof_image_url",
          )
          .gte("transaction_date", `${year}-01-01`)
          .lte("transaction_date", `${year}-12-31`)
          .order("transaction_date", { ascending: false }),
        supabase.from("transactions").select("type, amount"),
      ]);

      const queryErrors = [
        ["transaksi tahunan", transactionsResult.error],
        ["saldo sepanjang waktu", allTransactionsResult.error],
      ].filter(([, error]) => error);

      if (queryErrors.length > 0) {
        initialData.errorMessage = `Ringkasan kas gagal dimuat: ${queryErrors
          .map(
            ([source, error]) =>
              `${source}: ${getErrorMessage(error)}`,
          )
          .join("; ")}`;
      } else {
        initialData.transactions = transactionsResult.data ?? [];
        initialData.allTimeBalance = (
          allTransactionsResult.data ?? []
        ).reduce(
          (balance, transaction) =>
            balance +
            (transaction.type === "INCOME"
              ? transaction.amount
              : -transaction.amount),
          0,
        );
      }
    } catch (error) {
      initialData.errorMessage = `Ringkasan kas gagal dimuat: ${getErrorMessage(error)}`;
    }
  }

  return <PublicTransparencyView initialData={initialData} mode="dashboard" />;
}
