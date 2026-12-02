import { createClient } from "../../../../utils/supabase/server";
import { getSupabaseConfigErrorMessage } from "../../../../utils/supabase/config";
import {
  DuesMatrix,
  type DuesMatrixInitialData,
} from "../dues-matrix";

type DuesPageProps = {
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

export default async function DuesPage({ searchParams }: DuesPageProps) {
  const query = await searchParams;
  const year = getReportYear(query.year);
  const initialData: DuesMatrixInitialData = {
    year,
    members: [],
    payments: [],
    monthlyFee: null,
    errorMessage: "",
  };
  const supabase = await createClient();

  if (!supabase) {
    initialData.errorMessage = getSupabaseConfigErrorMessage();
  } else {
    try {
      const [membersResult, paymentsResult, settingsResult] = await Promise.all([
        supabase
          .from("members")
          .select("id, full_name, school_name, status")
          .order("full_name"),
        supabase
          .from("dues_payments")
          .select("member_id, year, month, amount_paid")
          .eq("year", year),
        supabase
          .from("settings")
          .select("monthly_fee_amount")
          .eq("id", 1)
          .maybeSingle(),
      ]);

      const queryErrors = [
        ["anggota", membersResult.error],
        ["pembayaran iuran", paymentsResult.error],
        ["pengaturan", settingsResult.error],
      ].filter(([, error]) => error);

      if (queryErrors.length > 0) {
        initialData.errorMessage = `Data matriks iuran gagal dimuat: ${queryErrors
          .map(
            ([source, error]) =>
              `${source}: ${getErrorMessage(error)}`,
          )
          .join("; ")}`;
      } else {
        initialData.members = membersResult.data ?? [];
        initialData.payments = paymentsResult.data ?? [];
        initialData.monthlyFee =
          settingsResult.data?.monthly_fee_amount ?? null;
      }
    } catch (error) {
      initialData.errorMessage = `Data matriks iuran gagal dimuat: ${getErrorMessage(error)}`;
    }
  }

  return <DuesMatrix initialData={initialData} />;
}
