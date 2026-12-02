import type { ReactNode } from "react";
import { AdminSidebarLayout } from "../../components/admin-sidebar-layout";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminSidebarLayout>{children}</AdminSidebarLayout>;
}
