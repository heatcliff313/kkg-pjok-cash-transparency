import Link from "next/link";
import {
  ArrowDownUp,
  ClipboardList,
  LogIn,
  LogOut,
  Settings,
  Users,
} from "lucide-react";
import { createClient } from "../../utils/supabase/server";
import { logout } from "../app/actions/auth";

type NavbarProps = {
  showLoginLink?: boolean;
};

const adminLinks = [
  { href: "/admin/dues", label: "Matriks Iuran", icon: ClipboardList },
  { href: "/admin/transactions", label: "Alur Kas", icon: ArrowDownUp },
  { href: "/admin/members", label: "Data Anggota", icon: Users },
  { href: "/admin/settings", label: "Pengaturan & Export", icon: Settings },
];

export async function Navbar({ showLoginLink = true }: NavbarProps) {
  const supabase = await createClient();
  let user = null;
  let connectionError = "";
  if (supabase) {
    try {
      const { data, error } = await supabase.auth.getUser();
      const isMissingSession =
        error?.name === "AuthSessionMissingError" ||
        error?.message === "Auth session missing!";
      if (error && !isMissingSession) {
        connectionError = `Status sesi Admin tidak dapat diverifikasi: ${error.message}`;
      } else {
        user = data.user;
      }
    } catch (error) {
      connectionError = `Status sesi Admin tidak dapat diverifikasi: ${
        error instanceof Error ? error.message : "terjadi kesalahan koneksi."
      }`;
    }
  }

  return (
    <header className="border-b border-border bg-white">
      <nav
        aria-label="Navigasi utama"
        className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8"
      >
        <Link
          href="/"
          className="shrink-0 text-base font-bold text-brand-navy sm:text-lg"
        >
          KKG PJOK <span className="font-medium text-text-secondary">Denpasar Timur</span>
        </Link>

        {user ? (
          <div className="flex flex-wrap items-center gap-2">
            {adminLinks.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-text-secondary transition hover:bg-slate-100 hover:text-brand-navy"
              >
                <Icon aria-hidden="true" size={16} />
                {label}
              </Link>
            ))}
            <form action={logout}>
              <button
                type="submit"
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-brand-navy transition hover:bg-slate-50"
              >
                <LogOut aria-hidden="true" size={16} />
                Logout
              </button>
            </form>
          </div>
        ) : showLoginLink ? (
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg bg-brand-navy px-4 text-sm font-semibold text-white transition hover:bg-brand-hover lg:self-auto"
          >
            <LogIn aria-hidden="true" size={17} />
            Login Admin
          </Link>
        ) : null}
      </nav>
      {connectionError ? (
        <p
          className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900"
          role="status"
        >
          {connectionError}
        </p>
      ) : null}
    </header>
  );
}
