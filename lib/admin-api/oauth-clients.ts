import { and, count, desc, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { oauthClients } from "@/lib/db/schema";
import type { ReadOAuthClientsAccess } from "@/lib/admin-api/permissions";
import { toContainsLikePattern } from "@/lib/admin-api/oauth-client-query";

export interface OAuthClientSummary {
  id: string;
  name: string;
  description: string | null;
  iconUrl: string | null;
  clientType: "public" | "confidential";
  isFirstParty: boolean | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OAuthClientListResult {
  clients: OAuthClientSummary[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

export async function listOAuthClients(params: {
  access: Exclude<ReadOAuthClientsAccess, { scope: "none" }>;
  page: number;
  pageSize: number;
  keyword?: string;
}): Promise<OAuthClientListResult> {
  const { access, page, pageSize } = params;
  const keyword = params.keyword?.trim();
  const keywordPattern = keyword ? toContainsLikePattern(keyword) : undefined;
  const accessCondition =
    access.scope === "selected"
      ? inArray(oauthClients.id, access.clientIds)
      : undefined;
  const keywordCondition = keywordPattern
    ? or(
        ilike(oauthClients.id, keywordPattern),
        ilike(oauthClients.name, keywordPattern),
        ilike(oauthClients.description, keywordPattern),
      )
    : undefined;
  // Count and fetch from the same authorized, filtered set.
  const whereCondition = and(accessCondition, keywordCondition);
  const [{ count: totalCount }] = await db
    .select({ count: count() })
    .from(oauthClients)
    .where(whereCondition);
  const pagination = {
    page,
    pageSize,
    totalCount,
    totalPages: Math.ceil(totalCount / pageSize),
  };
  if (page > pagination.totalPages) return { clients: [], pagination };
  const clients = await db
    .select({
      id: oauthClients.id,
      name: oauthClients.name,
      description: oauthClients.description,
      iconUrl: oauthClients.iconUrl,
      clientType: oauthClients.clientType,
      isFirstParty: oauthClients.isFirstParty,
      createdAt: oauthClients.createdAt,
      updatedAt: oauthClients.updatedAt,
    })
    .from(oauthClients)
    .where(whereCondition)
    .orderBy(desc(oauthClients.createdAt), desc(oauthClients.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return { clients, pagination };
}
