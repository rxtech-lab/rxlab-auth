import { beforeEach, expect, mock, test } from "bun:test";
import { users, passkeys, oauthClientUserRoles } from "@/lib/db/schema";
import { acceptsSignupEmail, signupMailbox } from "./signup-email";

const cache = new Map<string, string>();
const inserts: { table: unknown; data: unknown }[] = [];
const mail = mock();
const allowed = mock();
const existing = mock();
const tx = {
  query: { users: { findFirst: existing } },
  execute: mock(),
  insert(table: unknown) {
    return { values(data: { id: string; email: string }) {
      inserts.push({ table, data });
      return { onConflictDoNothing: () => ({ returning: () => [{ id: data.id, email: data.email }] }) };
    } };
  },
};
mock.module("@/lib/db", () => ({
  db: {
    query: { oauthClients: { findFirst: async () => ({ id: "client", defaultRoleId: "member" }) } },
    transaction: (cb: (arg: typeof tx) => unknown) => cb(tx),
  },
}));
mock.module("@/lib/redis", () => ({
  TTL: { EMAIL_VERIFICATION: 86400 },
  checkRateLimit: mock(),
  redis: {
    set: (key: string, value: string, { ex }: { ex: number }) => {
      expect(ex).toBe(86400);
      cache.set(key, value);
    },
    get: (key: string) => cache.get(key),
    getdel: (key: string) => {
      const value = cache.get(key);
      cache.delete(key);
      return value;
    },
    del: (key: string) => cache.delete(key),
    exists: (key: string) => cache.has(key),
  },
}));
mock.module("@/lib/email/resend", () => ({ sendEmail: mail }));
mock.module("@/lib/settings/sign-up", () => ({ checkSignUpAllowed: allowed }));
const { completeSignup, startSignup, resendSignup } = await import("./pending-signup");

const user = { userId: "id", email: "person@rxlab.app", displayName: "Person", clientId: "client" };
const passwordSignup = { ...user, passwordHash: "hashed-password" };
const token = () => mail.mock.calls[0][0].text.match(/token=(signup-[a-f0-9-]+)/)[1];

beforeEach(() => {
  process.env.SESSION_SECRET = "test-only-password-32-characters-minimum";
  process.env.E2E_SKIP_EMAIL_VERIFICATION = "false";
  cache.clear();
  inserts.length = 0;
  mail.mockReset();
  existing.mockResolvedValue(undefined);
  allowed.mockResolvedValue({ allowed: true });
});

test("no credentials or roles exist before inbox proof, and a token works only once", async () => {
  await startSignup(passwordSignup);
  expect(inserts).toHaveLength(0);
  expect([...cache.values()].join("")).not.toContain(passwordSignup.passwordHash);
  await resendSignup(user.email);
  expect(mail).toHaveBeenCalledTimes(2);
  expect(await completeSignup("signup-wrong")).toBeNull();
  const results = await Promise.all([completeSignup(token()), completeSignup(token())]);
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(inserts.map(i => i.table)).toEqual([users, oauthClientUserRoles]);
  expect(inserts[0].data).toMatchObject({ passwordHash: passwordSignup.passwordHash, emailVerified: true });
  expect(inserts[1].data).toMatchObject({ userId: user.userId, roleId: "member" });
  await resendSignup(user.email);
  expect(mail).toHaveBeenCalledTimes(2);
});

test("creates the attested passkey only for its confirmed user", async () => {
  await startSignup({ ...user, passkey: { id: "cred", publicKey: "key", name: "Passkey", counter: 0 } });
  expect(inserts).toHaveLength(0);
  expect(await completeSignup(token())).toEqual({ id: user.userId, email: user.email });
  expect(inserts.map(i => i.table)).toEqual([users, passkeys, oauthClientUserRoles]);
  expect(inserts[1].data).toMatchObject({ id: "cred", userId: user.userId });
});

test("rechecks signup policy and rejects a preexisting Gmail alias", async () => {
  await startSignup(passwordSignup);
  allowed.mockResolvedValue({ allowed: false });
  expect(await completeSignup(token())).toBeNull();
  allowed.mockResolvedValue({ allowed: true });
  existing.mockResolvedValue({ id: "another-user" });
  mail.mockReset();
  await startSignup({ ...passwordSignup, email: "per.son@googlemail.com" });
  expect(await completeSignup(token())).toBeNull();
  expect(tx.execute).toHaveBeenCalled();
  expect(inserts).toHaveLength(0);
});

test("expired and undeliverable links cannot create users", async () => {
  await startSignup(passwordSignup);
  cache.clear();
  expect(await completeSignup(token())).toBeNull();
  mail.mockReset();
  mail.mockRejectedValueOnce(new Error("delivery failed"));
  await expect(startSignup(passwordSignup)).rejects.toThrow("delivery failed");
  expect(await completeSignup(token())).toBeNull();
  expect(inserts).toHaveLength(0);
});

test("production ignores E2E bypass and normalizes only known aliases", () => {
  process.env.E2E_SKIP_EMAIL_VERIFICATION = "true";
  process.env.VERCEL_ENV = "production";
  try {
    for (const email of ["probe@EXAMPLE.com", "test@x.example.org", "p@x.xn-ai.xyz",
      "test@phone.rxlab.local", "person+probe@gmail.com", "x@invalid"]) {
      expect(acceptsSignupEmail(email)).toBe(false);
    }
    expect(acceptsSignupEmail("probe123@rxlab.app")).toBe(true);
    expect(signupMailbox("P.Erson+foo@googlemail.com")).toBe("person@gmail.com");
    expect(signupMailbox("p.erson@rxlab.app")).toBe("p.erson@rxlab.app");
  } finally {
    delete process.env.VERCEL_ENV;
    delete process.env.E2E_SKIP_EMAIL_VERIFICATION;
  }
});
