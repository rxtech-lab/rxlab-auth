import { NextRequest, NextResponse } from "next/server";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import { getWebAuthnChallenge } from "@/lib/redis";
import { requestPasskeySignup } from "@/lib/oauth/passkey-signup";
import { passkeyAccountCreationVerifyRequestSchema } from "@/lib/validations/oauth";
import {
  requireSignInMethod,
  validateClientRedirect,
  resolveRequestedScopes,
} from "@/lib/oauth/native-client";
import { normalizeContactIdentifier } from "@/lib/oauth/contact-identifier";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_request", error_description: "Body must be JSON" },
      { status: 400 },
    );
  }

  const parsed = passkeyAccountCreationVerifyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "invalid_request",
        error_description: parsed.error.issues[0]?.message,
      },
      { status: 400 },
    );
  }
  const data = parsed.data;

  const challengeData = await getWebAuthnChallenge(data.session_id);
  if (
    !challengeData ||
    challengeData.type !== "passkey-account-creation" ||
    challengeData.clientId !== data.client_id ||
    !challengeData.userId
  ) {
    return NextResponse.json(
      {
        error: "invalid_grant",
        error_description: "No account-creation challenge found",
      },
      { status: 400 },
    );
  }

  // Re-validate the stored redirect_uri against the client's current
  // allow-list (defense-in-depth, matches register/verify).
  const clientCheck = await validateClientRedirect({
    clientId: data.client_id,
    redirectUri: challengeData.redirectUri,
  });
  if (!clientCheck.ok) return clientCheck.response;
  const client = clientCheck.client;

  const scopeCheck = resolveRequestedScopes(data.scope, client);
  if (!scopeCheck.ok) return scopeCheck.response;
  const disabled = requireSignInMethod(client, "passkey");
  if (disabled) return disabled;

  const normalized = normalizeContactIdentifier(
    data.contact_identifier,
    data.contact_identifier_type,
  );
  if (!normalized.ok) {
    return NextResponse.json(
      { error: "invalid_request", error_description: normalized.reason },
      { status: 400 },
    );
  }

  return requestPasskeySignup({
    sessionId: data.session_id,
    challenge: challengeData.challenge,
    userId: challengeData.userId,
    clientId: client.id,
    headers: request.headers,
    credential: data.credential as RegistrationResponseJSON,
    email: normalized.storageEmail,
    displayName: data.name,
  });
}
