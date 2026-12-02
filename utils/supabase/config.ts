export type SupabasePublicConfig = {
  url: string;
  publicKey: string;
};

export function getSupabasePublicConfig(): SupabasePublicConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publicKey = [
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim(),
  ].find((key) => key && !/your-anon-key|your-publishable-key/i.test(key));

  if (
    !url ||
    !publicKey ||
    /your-project/i.test(url)
  ) {
    return null;
  }

  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      return null;
    }
  } catch {
    return null;
  }

  return { url, publicKey };
}

export function getSupabaseConfigErrorMessage(): string {
  return "Supabase belum dikonfigurasi. Salin .env.local.example menjadi .env.local, isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY atau NEXT_PUBLIC_SUPABASE_ANON_KEY dari dashboard Supabase, lalu mulai ulang server.";
}
