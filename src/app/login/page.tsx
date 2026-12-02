import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Navbar } from "../../components/navbar";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <>
      <Navbar showLoginLink={false} />
      <main className="flex min-h-[calc(100vh-73px)] items-center justify-center px-4 py-12 sm:px-6">
        <section className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-sm sm:p-9">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-text-secondary transition hover:text-brand-navy"
          >
            <ArrowLeft aria-hidden="true" size={16} />
            Kembali ke halaman utama
          </Link>

          <div className="mt-8 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-brand-navy">
            <ShieldCheck aria-hidden="true" size={25} />
          </div>
          <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-brand-navy">
            Area Pengurus
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-text-primary">
            Login Admin
          </h1>
          <p className="mt-2 text-sm leading-6 text-text-secondary">
            Masuk untuk mengelola iuran dan transparansi kas KKG PJOK Denpasar Timur.
          </p>

          <LoginForm />
          <p className="mt-6 border-t border-border pt-5 text-center text-xs leading-5 text-text-secondary">
            Akses ini khusus untuk pengurus KKG PJOK Denpasar Timur.
          </p>
        </section>
      </main>
    </>
  );
}
