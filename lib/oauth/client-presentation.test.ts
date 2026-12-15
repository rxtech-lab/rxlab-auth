import { describe, expect, mock, test } from "bun:test";

const client = {
  name: "Mango Mia",
  iconUrl: "https://example.com/mango.png",
  redirectUris: JSON.stringify(["https://*.example.com/callback"]),
  signInMethods: '{"password":false}',
};
const findFirst = mock(async (): Promise<typeof client | undefined> => client);
mock.module("@/lib/db", () => ({
  db: { query: { oauthClients: { findFirst } } },
}));

const { clientPresentation } = await import("./client-presentation");
const query = "?client_id=mango&redirect_uri=https%3A%2F%2Fapp.example.com%2Fcallback";

describe("OAuth client presentation", () => {
  test("uses registered branding and keeps the method restrictions", async () => {
    for (const path of ["/api/oauth/authorize", "/oauth/authorize"]) {
      expect(await clientPresentation(path + query + "&name=Other")).toEqual({
        brand: { name: client.name, iconUrl: client.iconUrl },
        signInMethods: client.signInMethods,
      });
    }
  });

  test("ignores unrelated, external and unregistered redirects", async () => {
    for (const path of [
      undefined,
      "/account" + query,
      "//example.com/oauth/authorize" + query,
      "/oauth/authorize?client_id=mango",
      "/oauth/authorize" + query.replace("example.com", "other.test"),
    ]) {
      expect(await clientPresentation(path)).toBeNull();
    }
  });

  test("unknown clients use ordinary sign-in", async () => {
    findFirst.mockResolvedValueOnce(undefined);
    expect(await clientPresentation("/oauth/authorize" + query)).toBeNull();
  });
});
