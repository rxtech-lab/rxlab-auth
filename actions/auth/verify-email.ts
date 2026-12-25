"use server";

import { verifyTurnstile } from "@/lib/auth/turnstile";
import { headers } from "next/headers";
import { completeSignup, resendSignup } from "@/lib/auth/pending-signup";
import { allowSignupAttempt } from "@/lib/auth/signup-rate";
import { emailSchema } from "@/lib/validations/auth";
import { db } from "@/lib/db";
import { users, emailVerificationTokens } from "@/lib/db/schema";
import { createSession } from "@/lib/auth/session";
import { sendEmail } from "@/lib/email/resend";
import {
  getVerificationEmailHtml,
  getVerificationEmailText,
} from "@/lib/email/templates";
import { eq, and, gt } from "drizzle-orm";
import { redirect } from "next/navigation";

export interface VerifyEmailResult {
  success: boolean;
  error?: string;
}

export async function verifyEmail(token: string, challenge?: string): Promise<VerifyEmailResult> {
  if (typeof token !== "string" || !token || token.length > 100) {
    return {
      success: false,
      error: "Verification token is required",
    };
  }

  try {
    if (!(await verifyTurnstile("verify_email", challenge))) {
      return { success: false, error: "Please retry the security check." };
    }
    const user = token.startsWith("signup-")
      ? await completeSignup(token)
      : await db.transaction(async (tx) => {
          // Preserve links already sent to existing unverified accounts.
          const [used] = await tx.delete(emailVerificationTokens)
            .where(and(
              eq(emailVerificationTokens.token, token),
              gt(emailVerificationTokens.expiresAt, new Date()),
            ))
            .returning({ userId: emailVerificationTokens.userId });
          if (!used) return null;
          const [verified] = await tx.update(users)
            .set({ emailVerified: true, updatedAt: new Date() })
            .where(and(eq(users.id, used.userId), eq(users.emailVerified, false)))
            .returning({ id: users.id, email: users.email });
          return verified;
        });
    if (!user) {
      return { success: false, error: "Invalid or expired verification link. Please sign up again." };
    }
    await createSession(user.id, user.email);

    return { success: true };
  } catch (error) {
    console.error("Email verification error:", error);
    return {
      success: false,
      error: "An error occurred during verification. Please try again.",
    };
  }
}

export async function verifyEmailAndRedirect(token: string, challenge?: string): Promise<void> {
  const result = await verifyEmail(token, challenge);

  if (result.success) {
    redirect("/account?verified=true");
  }

  throw new Error(result.error);
}

export async function resendVerificationEmail(
  email: string,
  challenge?: string,
): Promise<VerifyEmailResult> {
  if (!emailSchema.safeParse(email).success || email.length > 254) {
    return {
      success: false,
      error: "Email is required",
    };
  }

  try {
    if (!(await verifyTurnstile("resend", challenge))) {
      return { success: false, error: "Please retry the security check." };
    }
    email = email.toLowerCase();
    if (!(await allowSignupAttempt(await headers(), email))) {
      return { success: false, error: "Too many attempts. Try again in 15 minutes." };
    }
    // Find user
    const user = await db.query.users.findFirst({
      where: eq(users.email, email.toLowerCase()),
    });

    if (!user) {
      await resendSignup(email);
      return { success: true };
    }

    if (user.emailVerified) {
      return {
        success: false,
        error: "Email is already verified",
      };
    }

    // Delete existing tokens for this user
    await db
      .delete(emailVerificationTokens)
      .where(eq(emailVerificationTokens.userId, user.id));

    // Generate new token
    const token = crypto.randomUUID();
    const tokenId = crypto.randomUUID();
    const now = new Date();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    await db.insert(emailVerificationTokens).values({
      id: tokenId,
      userId: user.id,
      token,
      expiresAt,
      createdAt: now,
    });

    // Send email
    await sendEmail({
      to: email,
      subject: "Verify your email address",
      html: getVerificationEmailHtml(token),
      text: getVerificationEmailText(token),
    });

    return { success: true };
  } catch (error) {
    console.error("Resend verification error:", error);
    return {
      success: false,
      error: "An error occurred. Please try again.",
    };
  }
}
