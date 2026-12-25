import { sql } from "drizzle-orm";
import type { Database } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { emailSchema } from "@/lib/validations/auth";
import { isLocalVerificationTest } from "./test-mode";

const blockedDomains = [
  "example.com", "example.org", "example.net", "example", "invalid",
  "test", "localhost", "local", "xn-ai.xyz",
];

// Apply only to new identities. Never rewrite a login, recovery destination,
// whitelist entry or social provider link to point at a different account.
export function acceptsSignupEmail(email: string) {
  if (email.length > 254 || !emailSchema.safeParse(email).success) return false;
  const [local, domain] = email.toLowerCase().split("@");
  if (local.length > 64 || local.includes("+")) return false;
  if (isLocalVerificationTest() && domain === "example.com") return true;
  return !blockedDomains.some((d) => domain === d || domain.endsWith("." + d));
}

export function signupMailbox(email: string) {
  const [local, domain] = email.toLowerCase().split("@");
  if (domain === "gmail.com" || domain === "googlemail.com") {
    return local.split("+")[0].replaceAll(".", "") + "@gmail.com";
  }
  return email.toLowerCase();
}

// Serialize equivalent Gmail addresses across email and social signups.
// The users.email unique index covers exact duplicates for every domain.
export async function gmailAlreadyRegistered(
  tx: Parameters<Parameters<Database["transaction"]>[0]>[0],
  email: string,
) {
  const mailbox = signupMailbox(email);
  if (!mailbox.endsWith("@gmail.com")) return false;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${mailbox}, 0))`);
  const existing = await tx.query.users.findFirst({
    columns: { id: true },
    where: sql`lower(split_part(${users.email}, '@', 2)) in ('gmail.com', 'googlemail.com')
      and replace(split_part(lower(split_part(${users.email}, '@', 1)), '+', 1), '.', '') = ${mailbox.split("@")[0]}`,
  });
  return !!existing;
}
