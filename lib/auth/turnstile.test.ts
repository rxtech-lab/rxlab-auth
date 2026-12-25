import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { verifyTurnstile } from "./turnstile";

const originalFetch = globalThis.fetch;
const env = { ...process.env };
const siteverify = mock();
beforeEach(() => {
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "site";
  process.env.TURNSTILE_SECRET_KEY = "secret";
  process.env.NEXT_PUBLIC_APP_URL = "https://auth.rxlab.app";
  siteverify.mockReset();
  globalThis.fetch = siteverify as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const key of ["NEXT_PUBLIC_TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY", "NEXT_PUBLIC_APP_URL"]) {
    if (env[key] === undefined) delete process.env[key];
    else process.env[key] = env[key];
  }
});

test("requires a server-validated token for the expected action and hostname", async () => {
  const valid = { success: true, hostname: "auth.rxlab.app", action: "signup" };
  for (const result of [valid, { ...valid, success: false }, { ...valid, hostname: "other.app" }, { ...valid, action: "resend" }]) {
    siteverify.mockResolvedValueOnce(Response.json(result));
    expect(await verifyTurnstile("signup", "token")).toBe(result === valid);
  }
  siteverify.mockRejectedValueOnce(new Error("offline"));
  expect(await verifyTurnstile("verify_email", "token")).toBe(false);
});

test("missing response or partial configuration fails closed", async () => {
  expect(await verifyTurnstile("signup")).toBe(false);
  expect(await verifyTurnstile("signup", "x".repeat(2049))).toBe(false);
  delete process.env.TURNSTILE_SECRET_KEY;
  expect(await verifyTurnstile("signup", "token")).toBe(false);
  delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  expect(await verifyTurnstile("signup")).toBe(true);
  expect(siteverify).not.toHaveBeenCalled();
});
