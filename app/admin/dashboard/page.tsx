import { Overview } from "@/components/admin/overview";
import { db } from "@/lib/db";
import { oauthClients, users, oauthConsents } from "@/lib/db/schema";
import { count } from "drizzle-orm";

export const metadata = {
  title: "Dashboard - Admin",
  description: "Admin dashboard overview",
};

export default async function AdminDashboardPage() {
  const [clientCount] = await db.select({ count: count() }).from(oauthClients);
  const [userCount] = await db.select({ count: count() }).from(users);
  const [consentCount] = await db
    .select({ count: count() })
    .from(oauthConsents);

  return (
    <Overview
      clients={clientCount.count}
      users={userCount.count}
      consents={consentCount.count}
    />
  );
}
