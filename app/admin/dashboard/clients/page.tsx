import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { listOAuthClients } from "@/lib/admin-api/oauth-clients";
import { ClientList } from "@/components/admin/client-list";
import {
  buildQueryString,
  parsePageParam,
  parsePageSizeParam,
  resolvePagination,
} from "@/lib/admin/pagination";

export const metadata = {
  title: "OAuth Clients - Admin",
  description: "Manage OAuth client applications",
};

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; pageSize?: string }>;
}) {
  const params = await searchParams;
  const requestedPage = parsePageParam(params.page);
  const pageSize = parsePageSizeParam(params.pageSize);

  await requireAdmin();
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const {
    clients,
    pagination: { totalCount },
  } = await listOAuthClients({
    access: { scope: "all", clientIds: [] },
    keyword: q,
    page: requestedPage,
    pageSize,
  });
  const pagination = resolvePagination({ totalCount, requestedPage, pageSize });
  if (pagination.wasClamped)
    redirect(
      "/admin/dashboard/clients" +
        buildQueryString({ page: pagination.page, pageSize, q }),
    );
  return <ClientList clients={clients} pagination={pagination} q={q} />;
}
