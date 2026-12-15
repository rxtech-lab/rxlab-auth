import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { oauthClients } from "@/lib/db/schema";
import { matchRedirectUri } from "./redirect-uri";

// Presentation only. Authorization and method enforcement stay in the OAuth routes.
export async function clientPresentation(redirect?: string) {
  if (!redirect?.startsWith("/") || redirect.startsWith("//")) return null;
  const base = "https://auth.invalid";
  const url = URL.parse(redirect, base);
  if (!url || url.origin !== base ||
      !["/api/oauth/authorize", "/oauth/authorize"].includes(url.pathname)) return null;

  const id = url.searchParams.get("client_id");
  const callback = url.searchParams.get("redirect_uri");
  if (!id || !callback) return null;

  const client = await db.query.oauthClients.findFirst({
    where: eq(oauthClients.id, id),
    columns: { name: true, iconUrl: true, signInMethods: true, redirectUris: true },
  });
  if (!client || !matchRedirectUri(callback, JSON.parse(client.redirectUris))) return null;
  return {
    brand: { name: client.name, iconUrl: client.iconUrl },
    signInMethods: client.signInMethods,
  };
}
