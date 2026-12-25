import { createHash } from "node:crypto";
import { checkRateLimit } from "@/lib/redis";
import { signupMailbox } from "./signup-email";
import { isLocalVerificationTest } from "./test-mode";

export function signupDigest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export async function allowSignupAttempt(headers: Headers, email?: string) {
  if (isLocalVerificationTest()) return true;
  const ip = headers.get("x-real-ip") || headers.get("x-forwarded-for")?.split(",")[0].trim();
  const bucket = email ? "signup" : "passkey-options";
  if (ip && !(await checkRateLimit(`${bucket}:ip:${signupDigest(ip)}`, email ? 5 : 15)).allowed) {
    return false;
  }
  if (!email) return true;
  const key = signupDigest(signupMailbox(email));
  return (await checkRateLimit(`signup:email:${key}`, 3)).allowed;
}
