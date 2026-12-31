import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  users,
  oauthClients,
  oauthClientRoles,
  oauthClientUserRoles,
} from "@/lib/db/schema";
import { getUserSignedInApps } from "@/lib/admin/sign-in-history";
import { SignedInAppList } from "@/components/admin/signed-in-app-list";
import { UserDetail } from "@/components/admin/user-detail";

export const metadata = { title: "User details - Admin" };
export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const user = await db.query.users.findFirst({
    columns: {
      id: true,
      email: true,
      username: true,
      displayName: true,
      emailVerified: true,
      createdAt: true,
      adminApiPermissions: true,
    },
    where: eq(users.id, id),
  });
  if (!user) notFound();
  const [clients, roles, assigned, apps] = await Promise.all([
    db
      .select({ id: oauthClients.id, name: oauthClients.name })
      .from(oauthClients)
      .orderBy(asc(oauthClients.name)),
    db
      .select({
        id: oauthClientRoles.id,
        clientId: oauthClientRoles.clientId,
        key: oauthClientRoles.key,
        name: oauthClientRoles.name,
        app: oauthClients.name,
      })
      .from(oauthClientRoles)
      .innerJoin(oauthClients, eq(oauthClientRoles.clientId, oauthClients.id))
      .orderBy(asc(oauthClients.name), asc(oauthClientRoles.name)),
    db
      .select({ id: oauthClientUserRoles.roleId })
      .from(oauthClientUserRoles)
      .where(eq(oauthClientUserRoles.userId, id)),
    getUserSignedInApps(id),
  ]);
  return (
    <UserDetail
      key={id}
      user={user}
      clients={clients}
      roles={roles}
      assigned={assigned.map((row) => row.id)}
    >
      <SignedInAppList apps={apps} />
    </UserDetail>
  );
}
