"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { createClient } from "../../../utils/supabase/client";
import { getSupabaseConfigErrorMessage } from "../../../utils/supabase/config";

export function LoginForm() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const configError = getSupabaseConfigErrorMessage();
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage("");

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const supabase = createClient();
    if (!supabase) {
      setErrorMessage(configError);
      setIsSubmitting(false);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setErrorMessage(`Gagal masuk: ${error.message}`);
      setIsSubmitting(false);
      return;
    }

    router.replace("/admin");
    router.refresh();
  }

  return (
    <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
      {!createClient() ? (
        <p
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900"
          role="status"
        >
          {configError}
        </p>
      ) : null}
      <div>
        <label
          htmlFor="email"
          className="mb-2 block text-sm font-semibold text-text-primary"
        >
          Email Admin
        </label>
        <div className="relative">
          <Mail
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            size={18}
          />
          <input
            autoComplete="username"
            className="min-h-12 w-full rounded-lg border border-border bg-white pl-11 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10"
            id="email"
            name="email"
            placeholder="nama@email.com"
            required
            type="email"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-2 block text-sm font-semibold text-text-primary"
        >
          Kata Sandi
        </label>
        <div className="relative">
          <LockKeyhole
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            size={18}
          />
          <input
            autoComplete="current-password"
            className="min-h-12 w-full rounded-lg border border-border bg-white pl-11 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/10"
            id="password"
            name="password"
            placeholder="Masukkan kata sandi"
            required
            type="password"
          />
        </div>
      </div>

      {errorMessage ? (
        <p
          aria-live="polite"
          className="rounded-lg border border-expense-icon/20 bg-expense-badge px-4 py-3 text-sm text-expense-text"
          role="alert"
        >
          {errorMessage}
        </p>
      ) : null}

      <button
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-navy px-5 text-sm font-semibold text-white transition hover:bg-brand-hover focus:outline-none focus:ring-2 focus:ring-brand-navy focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
        disabled={isSubmitting}
        type="submit"
      >
        {isSubmitting ? (
          <>
            <LoaderCircle aria-hidden="true" className="animate-spin" size={18} />
            Memverifikasi...
          </>
        ) : (
          <>
            Masuk ke Dashboard
            <ArrowRight aria-hidden="true" size={18} />
          </>
        )}
      </button>
    </form>
  );
}
