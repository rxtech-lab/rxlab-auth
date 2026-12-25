import { NextResponse } from "next/server";
import { verifyRegistrationResponse, type RegistrationResponseJSON } from "@simplewebauthn/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { deleteWebAuthnChallenge } from "@/lib/redis";
import { rpID, expectedOrigins, base64UrlEncode } from "@/lib/webauthn/config";
import { checkSignUpAllowed } from "@/lib/settings/sign-up";
import { startSignup } from "@/lib/auth/pending-signup";
import { acceptsSignupEmail } from "@/lib/auth/signup-email";
import { allowSignupAttempt } from "@/lib/auth/signup-rate";

function fail(status: number, error: string, error_description: string) {
  return NextResponse.json({ error, error_description }, { status });
}

// A successful WebAuthn ceremony only proves control of a credential.
// Neither the native sheet nor an attestation proves who owns the mailbox.
export async function requestPasskeySignup(input: {
  sessionId: string;
  challenge: string;
  userId: string;
  clientId: string;
  email: string;
  displayName?: string;
  credential: RegistrationResponseJSON;
  headers: Headers;
}) {
  const { email, credential, sessionId, userId, clientId } = input;
  if (!acceptsSignupEmail(email)) {
    return fail(400, "invalid_request", "Use an email address without a + tag on a supported domain.");
  }
  if (!(await checkSignUpAllowed(email)).allowed) {
    return fail(403, "access_denied", "Sign-up is currently restricted.");
  }
  if (!(await allowSignupAttempt(input.headers, email))) {
    return fail(429, "rate_limited", "Too many attempts. Try again in 15 minutes.");
  }
  if (await db.query.users.findFirst({ where: eq(users.email, email) })) {
    await deleteWebAuthnChallenge(sessionId);
    return fail(409, "user_exists", "An account with this email already exists");
  }

  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: credential,
      expectedChallenge: input.challenge,
      expectedOrigin: expectedOrigins,
      expectedRPID: rpID,
    });
  } catch {
    return fail(400, "invalid_grant", "Verification failed");
  }
  if (!verification.verified || !verification.registrationInfo) {
    return fail(400, "invalid_grant", "Verification failed");
  }

  const { credential: cred, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
  await deleteWebAuthnChallenge(sessionId);
  try {
    await startSignup({
      userId,
      clientId,
      email,
      displayName: input.displayName || email.split("@")[0],
      passkey: {
        id: cred.id,
        name: "Passkey",
        publicKey: base64UrlEncode(cred.publicKey),
        counter: cred.counter,
        deviceType: credentialDeviceType,
        backedUp: credentialBackedUp,
        transports: credential.response.transports ? JSON.stringify(credential.response.transports) : null,
      },
    });
  } catch {
    return fail(503, "server_error", "Could not send verification email. Please try again.");
  }

  // Existing passkey clients decode every 2xx as a token response. Return
  // an actionable OAuth error so they can display the required next step.
  return NextResponse.json({
    error: "email_verification_required",
    error_description: "Confirm your email, then sign in with your passkey.",
    email_verification_required: true,
  }, { status: 403 });
}
