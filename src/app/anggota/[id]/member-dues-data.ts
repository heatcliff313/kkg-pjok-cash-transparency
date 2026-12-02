import { createClient } from "../../../../utils/supabase/server";
import { getSupabaseConfigErrorMessage } from "../../../../utils/supabase/config";
import type { MemberDuesInitialData } from "./member-dues-detail";

export function getReportYear(value: string | string[] | undefined) {
  const rawYear = Array.isArray(value) ? value[0] : value;
  const year = Number(rawYear);
  return Number.isInteger(year) && year >= 1900 && year <= 9999 ? year : 2026;
}

export async function fetchMemberDuesInitialData(
  id: string,
  year: number,
): Promise<MemberDuesInitialData> {
  const initialData: MemberDuesInitialData = {
    key: `${id}:${year}`,
    member: null,
    payments: [],
    error: "",
    canManage: false,
    authWarning: "",
  };
  const supabase = await createClient();

  if (!supabase) {
    initialData.error = getSupabaseConfigErrorMessage();
    return initialData;
  }

  try {
    const [memberResult, paymentsResult, sessionResult] = await Promise.all([
      supabase
        .from("members")
        .select("id, full_name, school_name, status")
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("dues_payments")
        .select("month, amount_paid, paid_at")
        .eq("member_id", id)
        .eq("year", year)
        .order("month"),
      supabase.auth.getSession(),
    ]);

    if (memberResult.error) throw memberResult.error;
    if (paymentsResult.error) throw paymentsResult.error;
    if (!memberResult.data) {
      throw new Error("Anggota yang diminta tidak ditemukan.");
    }

    initialData.member = memberResult.data;
    initialData.payments = paymentsResult.data ?? [];
    initialData.canManage =
      Boolean(sessionResult.data.session?.user) && !sessionResult.error;
    initialData.authWarning =
      sessionResult.error &&
      sessionResult.error.name !== "AuthSessionMissingError" &&
      sessionResult.error.message !== "Auth session missing!"
        ? `Status sesi Admin tidak dapat diverifikasi: ${sessionResult.error.message}`
        : "";
  } catch (error) {
    initialData.error = `Rincian iuran gagal dimuat: ${
      error instanceof Error ? error.message : "Terjadi kesalahan."
    }`;
  }

  return initialData;
}
