import { sealData, unsealData } from "iron-session";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { oauthClients, oauthClientUserRoles, passkeys, users, type NewPasskey } from "@/lib/db/schema";
import { sendEmail } from "@/lib/email/resend";
import { getVerificationEmailHtml, getVerificationEmailText } from "@/lib/email/templates";
import { generateAvatarSeed } from "@/lib/identicon/generate";
import { redis, TTL } from "@/lib/redis";
import { checkSignUpAllowed } from "@/lib/settings/sign-up";
import { acceptsSignupEmail, gmailAlreadyRegistered } from "./signup-email";
import { signupDigest } from "./signup-rate";
import { isSignInMethodEnabled, parseSignInMethods } from "./sign-in-methods";

type Signup = {
  userId: string;
  email: string;
  displayName: string;
  clientId?: string;
} & (
  | { passwordHash: string; passkey?: never }
  | { passwordHash?: never; passkey: Omit<NewPasskey, "userId" | "createdAt"> }
);

const pendingKey = (token: string) => "signup:pending:" + signupDigest(token);
const resendKey = (email: string) => "signup:resend:" + signupDigest(email);

async function sendLink(email: string, token: string) {
  await sendEmail({
    to: email,
    subject: "Verify your email address",
    html: getVerificationEmailHtml(token),
    text: getVerificationEmailText(token),
  });
}

// Keep unconfirmed credentials out of the user, role and passkey tables.
// Each link is bound to exactly the credentials submitted in that request.
export async function startSignup(signup: Signup) {
  const token = "signup-" + crypto.randomUUID();
  const ttl = TTL.EMAIL_VERIFICATION;
  const sealed = await sealData(signup, { password: process.env.SESSION_SECRET!, ttl });
  await redis.set(pendingKey(token), sealed, { ex: ttl });
  try {
    await redis.set(resendKey(signup.email), token, { ex: ttl });
    await sendLink(signup.email, token);
  } catch (error) {
    await redis.del(pendingKey(token));
    throw error;
  }
}

export async function resendSignup(email: string) {
  const token = await redis.get<string>(resendKey(email));
  if (token && await redis.exists(pendingKey(token))) {
    await sendLink(email, token);
  }
}

export async function completeSignup(token: string) {
  const sealed = await redis.getdel<string>(pendingKey(token));
  if (!sealed) return null;
  const signup = await unsealData<Signup>(sealed, {
    password: process.env.SESSION_SECRET!,
    ttl: TTL.EMAIL_VERIFICATION,
  });
  const { email, displayName, userId, passwordHash, passkey, clientId } = signup;
  if (!email || !acceptsSignupEmail(email) || !(await checkSignUpAllowed(email)).allowed) {
    return null;
  }

  const client = clientId
    ? await db.query.oauthClients.findFirst({ where: eq(oauthClients.id, clientId) })
    : undefined;
  if (clientId && (!client || !isSignInMethodEnabled(
    parseSignInMethods(client.signInMethods), passkey ? "passkey" : "password",
  ))) return null;

  return db.transaction(async (tx) => {
    if (await gmailAlreadyRegistered(tx, email)) return null;
    const now = new Date();
    const [created] = await tx.insert(users).values({
      id: userId,
      email,
      emailVerified: true,
      passwordHash: passwordHash ?? null,
      displayName,
      avatarSeed: generateAvatarSeed(),
      createdAt: now,
      updatedAt: now,
    }).onConflictDoNothing().returning({ id: users.id, email: users.email });
    if (!created) return null;
    if (passkey) {
      await tx.insert(passkeys).values({ ...passkey, userId, createdAt: now });
    }
    if (client?.defaultRoleId) {
      await tx.insert(oauthClientUserRoles).values({
        id: crypto.randomUUID(),
        clientId: client.id,
        userId,
        roleId: client.defaultRoleId,
        createdAt: now,
      });
    }
    return created;
  });
}
