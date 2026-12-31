import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/session";
import { QueryProvider } from "@/providers/query-provider";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import { AdminShell } from "@/components/admin/admin-shell";
import { adminLogout } from "@/actions/admin/logout";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();

  if (!session.isAdmin) {
    redirect("/admin");
  }

  return (
    <AppRouterCacheProvider>
      <QueryProvider>
        <AdminShell logout={adminLogout}>{children}</AdminShell>
      </QueryProvider>
    </AppRouterCacheProvider>
  );
}
