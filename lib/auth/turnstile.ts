export type TurnstileAction = "signup" | "verify_email" | "resend";

export async function verifyTurnstile(action: TurnstileAction, token?: string) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  // Optional until a widget is provisioned. Partial configuration fails closed.
  if (!siteKey && !secret) return true;
  if (!siteKey || !secret || typeof token !== "string" || !token || token.length > 2048) {
    return false;
  }
  try {
    const hostname = new URL(process.env.NEXT_PUBLIC_APP_URL!).hostname;
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const result = await response.json();
    return result.success === true && result.hostname === hostname && result.action === action;
  } catch {
    return false;
  }
}
