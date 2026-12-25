import { emailSchema } from "@/lib/validations/auth";

export function normalizeContactIdentifier(
  raw: string,
  type: "email" | "phone_number",
): { ok: true; storageEmail: string } | { ok: false; reason: string } {
  // No SMS proof is available. A synthetic address would skip inbox verification.
  if (type !== "email") {
    return { ok: false, reason: "Use an email address instead of a phone number to sign up." };
  }
  const email = raw.trim().toLowerCase();
  if (!emailSchema.safeParse(email).success) {
    return { ok: false, reason: "contact_identifier must be a valid email" };
  }
  return { ok: true, storageEmail: email };
}
