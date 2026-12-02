"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowDownUp,
  ChartNoAxesCombined,
  ClipboardList,
  LogOut,
  Menu,
  Settings,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";
import { logout } from "../app/actions/auth";

const adminLinks = [
  { href: "/admin", label: "Dashboard", icon: ChartNoAxesCombined },
  { href: "/admin/dues", label: "Iuran Anggota", icon: ClipboardList },
  { href: "/admin/transactions", label: "Alur Kas", icon: ArrowDownUp },
  { href: "/admin/members", label: "Data Anggota", icon: Users },
  { href: "/admin/settings", label: "Pengaturan & Export", icon: Settings },
];

function isActiveLink(pathname: string, href: string) {
  return href === "/admin"
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarContent({
  pathname,
  onNavigate,
  onClose,
}: {
  pathname: string;
  onNavigate: () => void;
  onClose: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between border-b border-border px-5 py-5">
        <div>
          <p className="text-sm font-bold leading-5 text-brand-navy">
            KKG PJOK
            <span className="block font-medium text-text-secondary">Denpasar Timur</span>
          </p>
          <span className="mt-3 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-brand-navy">
            Admin Panel
          </span>
        </div>
        <button
          aria-label="Tutup menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-text-secondary transition hover:bg-slate-100 hover:text-brand-navy md:hidden"
          onClick={onClose}
          type="button"
        >
          <X aria-hidden="true" size={20} />
        </button>
      </div>

      <nav
        aria-label="Navigasi Admin"
        className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-5"
      >
        {adminLinks.map(({ href, label, icon: Icon }) => {
          const active = isActiveLink(pathname, href);
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition ${
                active
                  ? "bg-brand-navy text-white shadow-sm"
                  : "text-text-secondary hover:bg-slate-100 hover:text-brand-navy"
              }`}
              href={href}
              key={href}
              onClick={onNavigate}
            >
              <Icon aria-hidden="true" size={18} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-border p-4 pb-14 md:pb-6">
        <form action={logout}>
          <button
            className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
            type="submit"
          >
            <LogOut aria-hidden="true" size={17} />
            Logout
          </button>
        </form>
      </div>
    </div>
  );
}

export function AdminSidebarLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const activePage = adminLinks.find(({ href }) =>
    isActiveLink(pathname, href),
  );
  const closeDrawer = () => setIsDrawerOpen(false);

  return (
    <div className="min-h-screen md:pl-64">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-white px-4 md:hidden">
        <p className="truncate text-sm font-bold text-brand-navy">
          {activePage?.label ?? "Admin Panel"}
        </p>
        <button
          aria-expanded={isDrawerOpen}
          aria-label="Buka menu Admin"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-brand-navy transition hover:bg-slate-100"
          onClick={() => setIsDrawerOpen(true)}
          type="button"
        >
          <Menu aria-hidden="true" size={22} />
        </button>
      </header>

      <aside className="fixed inset-y-0 left-0 z-40 hidden h-dvh w-64 flex-col border-r border-border bg-white md:flex">
        <SidebarContent
          onClose={closeDrawer}
          onNavigate={closeDrawer}
          pathname={pathname}
        />
      </aside>

      {isDrawerOpen ? (
        <button
          aria-label="Tutup menu Admin"
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={closeDrawer}
          type="button"
        />
      ) : null}
      <aside
        aria-hidden={!isDrawerOpen}
        aria-label="Menu Admin"
        aria-modal={isDrawerOpen ? true : undefined}
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-64 flex-col border-r border-border bg-white shadow-xl transition-transform duration-300 ease-in-out md:hidden ${
          isDrawerOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        inert={!isDrawerOpen}
        role="dialog"
      >
        <SidebarContent
          onClose={closeDrawer}
          onNavigate={closeDrawer}
          pathname={pathname}
        />
      </aside>

      <div>{children}</div>
    </div>
  );
}
