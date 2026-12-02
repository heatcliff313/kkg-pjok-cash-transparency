"use server";

import { redirect } from "next/navigation";
import { createClient } from "../../../utils/supabase/server";
import { getSupabaseConfigErrorMessage } from "../../../utils/supabase/config";

export async function logout() {
  const supabase = await createClient();
  if (!supabase) {
    throw new Error(getSupabaseConfigErrorMessage());
  }

  const { error } = await supabase.auth.signOut();

  if (error) {
    throw new Error(`Gagal keluar: ${error.message}`);
  }

  redirect("/");
}
