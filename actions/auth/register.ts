"use server";

import { isLocalVerificationTest } from "@/lib/auth/test-mode";
import { db } from "@/lib/db";
import {
  users,
  oauthClients,
  oauthClientUserRoles,
} from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { verifyTurnstile } from "@/lib/auth/turnstile";
import { headers } from "next/headers";
import { startSignup } from "@/lib/auth/pending-signup";
import { acceptsSignupEmail } from "@/lib/auth/signup-email";
import { allowSignupAttempt } from "@/lib/auth/signup-rate";
import { registerSchema, type RegisterInput } from "@/lib/validations/auth";
import { generateAvatarSeed } from "@/lib/identicon/generate";
import { checkSignUpAllowed } from "@/lib/settings/sign-up";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";

export interface RegisterResult {
  success: boolean;
  error?: string;
}

export async function register(input: RegisterInput, challenge?: string): Promise<RegisterResult> {
  // Validate input
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid input",
    };
  }

  const { email, password, displayName, oauthClientId } = parsed.data;

  if (!acceptsSignupEmail(email)) {
    return { success: false, error: "Use a real email address without a + tag." };
  }

  if (!(await verifyTurnstile("signup", challenge))) {
    return { success: false, error: "Please retry the security check." };
  }

  // Check if sign-up is allowed
  const signUpCheck = await checkSignUpAllowed(email);
  if (!signUpCheck.allowed) {
    return {
      success: false,
      error:
        signUpCheck.reason === "disabled"
          ? "Sign-up is currently disabled. Please contact an administrator."
          : "Sign-up is restricted. Your email is not on the approved list.",
    };
  }

  try {
    if (!(await allowSignupAttempt(await headers(), email))) {
      return { success: false, error: "Too many attempts. Try again in 15 minutes." };
    }
    // Check if user already exists
    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, email.toLowerCase()),
    });

    if (existingUser) {
      return {
        success: false,
        error: "An account with this email already exists",
      };
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Generate user ID and avatar seed
    const userId = crypto.randomUUID();
    const avatarSeed = generateAvatarSeed();
    const now = new Date();
    const oauthClient = oauthClientId
      ? await db.query.oauthClients.findFirst({
          where: eq(oauthClients.id, oauthClientId),
        })
      : undefined;

    // Skip email verification in E2E test environment
    if (isLocalVerificationTest()) {
      // Create user with email already verified
      await db.transaction(async (tx) => {
        await tx.insert(users).values({
          id: userId,
          email: email.toLowerCase(),
          passwordHash,
          displayName: displayName || email.split("@")[0],
          avatarSeed,
          emailVerified: true,
          createdAt: now,
          updatedAt: now,
        });

        if (oauthClient?.defaultRoleId) {
          await tx.insert(oauthClientUserRoles).values({
            id: crypto.randomUUID(),
            clientId: oauthClient.id,
            userId,
            roleId: oauthClient.defaultRoleId,
            createdAt: now,
          });
        }
      });

      // Create session
      await createSession(userId, email.toLowerCase());

      return { success: true };
    }

    await startSignup({
      userId,
      email: email.toLowerCase(),
      passwordHash,
      displayName: displayName || email.split("@")[0],
      clientId: oauthClient?.id,
    });

    return { success: true };
  } catch (error) {
    console.error("Registration error:", error);
    return {
      success: false,
      error: "An error occurred during registration. Please try again.",
    };
  }
}

export async function registerAndRedirect(input: RegisterInput, challenge?: string): Promise<void> {
  const result = await register(input, challenge);

  if (result.success) {
    if (isLocalVerificationTest()) {
      redirect("/account?setup=passkey");
    } else {
      redirect("/verify-email?sent=true");
    }
  }

  // If there's an error, throw it so the form can handle it
  throw new Error(result.error);
}
