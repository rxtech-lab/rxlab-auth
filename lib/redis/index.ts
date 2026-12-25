import { Redis } from "@upstash/redis";

export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

// Key prefixes for different data types
export const REDIS_KEYS = {
  // WebAuthn challenges
  WEBAUTHN_CHALLENGE: (sessionId: string) => `webauthn:challenge:${sessionId}`,
  // OAuth authorization codes
  OAUTH_CODE: (code: string) => `oauth:code:${code}`,
  // Rate limiting
  RATE_LIMIT: (key: string) => `rate:${key}`,
  // Email verification (for quick lookup)
  EMAIL_VERIFICATION: (token: string) => `email:verify:${token}`,
  // Password reset (for quick lookup)
  PASSWORD_RESET: (token: string) => `password:reset:${token}`,
  // Sign in with Apple: single-use nonce for the native (ASAuthorization) flow
  APPLE_NONCE: (sessionId: string) => `apple:nonce:${sessionId}`,
} as const;

// Default TTLs in seconds
export const TTL = {
  WEBAUTHN_CHALLENGE: 5 * 60, // 5 minutes
  OAUTH_CODE: 10 * 60, // 10 minutes
  EMAIL_VERIFICATION: 24 * 60 * 60, // 24 hours
  PASSWORD_RESET: 60 * 60, // 1 hour
  RATE_LIMIT_WINDOW: 15 * 60, // 15 minutes
  APPLE_NONCE: 5 * 60, // 5 minutes
} as const;

// OAuth authorization code data
export interface OAuthCodeData {
  clientId: string;
  userId: string;
  redirectUri: string;
  scopes: string[];
  codeChallenge: string;
  codeChallengeMethod: string;
  nonce?: string;
  createdAt: number;
}

// WebAuthn challenge data
export interface WebAuthnChallengeData {
  challenge: string;
  userId?: string;
  type:
    | "registration"
    | "authentication"
    | "native-registration"
    | "native-authentication"
    | "passkey-upgrade"
    | "passkey-account-creation";
  createdAt: number;
  // Native (OAuth) passkey flows pin the challenge to a specific client.
  clientId?: string;
  // Native passkey flows: redirect_uri the OPTIONS request validated against.
  // Stored so VERIFY can re-validate it against the client's current
  // redirect-URI allow-list (defense-in-depth).
  redirectUri?: string;
  // Native registration only: pending user-to-be-created
  pendingEmail?: string;
  pendingDisplayName?: string;
}

// Helper functions
export async function storeOAuthCode(
  code: string,
  data: OAuthCodeData
): Promise<void> {
  await redis.set(REDIS_KEYS.OAUTH_CODE(code), JSON.stringify(data), {
    ex: TTL.OAUTH_CODE,
  });
}

export async function getOAuthCode(code: string): Promise<OAuthCodeData | null> {
  const data = await redis.get<string>(REDIS_KEYS.OAUTH_CODE(code));
  if (!data) return null;
  return typeof data === "string" ? JSON.parse(data) : data;
}

export async function deleteOAuthCode(code: string): Promise<void> {
  await redis.del(REDIS_KEYS.OAUTH_CODE(code));
}

export async function storeWebAuthnChallenge(
  sessionId: string,
  data: WebAuthnChallengeData
): Promise<void> {
  await redis.set(
    REDIS_KEYS.WEBAUTHN_CHALLENGE(sessionId),
    JSON.stringify(data),
    { ex: TTL.WEBAUTHN_CHALLENGE }
  );
}

export async function getWebAuthnChallenge(
  sessionId: string
): Promise<WebAuthnChallengeData | null> {
  const data = await redis.get<string>(REDIS_KEYS.WEBAUTHN_CHALLENGE(sessionId));
  if (!data) return null;
  return typeof data === "string" ? JSON.parse(data) : data;
}

export async function deleteWebAuthnChallenge(sessionId: string): Promise<void> {
  await redis.del(REDIS_KEYS.WEBAUTHN_CHALLENGE(sessionId));
}

// Sign in with Apple native nonce.
//
// The identity token an iOS/macOS app gets from ASAuthorizationAppleIDProvider
// is audience-bound to the app's bundle ID, but nothing in the token alone
// stops it being replayed within its 10-minute validity window. Handing out a
// server-generated nonce first — and deleting it on use — makes each token
// single-use, the same shape as the WebAuthn challenge flow above.
export interface AppleNonceData {
  nonce: string;
  clientId: string;
  redirectUri: string;
  createdAt: number;
}

export async function storeAppleNonce(
  sessionId: string,
  data: AppleNonceData
): Promise<void> {
  await redis.set(REDIS_KEYS.APPLE_NONCE(sessionId), JSON.stringify(data), {
    ex: TTL.APPLE_NONCE,
  });
}

export async function getAppleNonce(
  sessionId: string
): Promise<AppleNonceData | null> {
  const data = await redis.get<string>(REDIS_KEYS.APPLE_NONCE(sessionId));
  if (!data) return null;
  return typeof data === "string" ? JSON.parse(data) : data;
}

export async function deleteAppleNonce(sessionId: string): Promise<void> {
  await redis.del(REDIS_KEYS.APPLE_NONCE(sessionId));
}

// Rate limiting helper
export async function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowSeconds: number = TTL.RATE_LIMIT_WINDOW
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const redisKey = REDIS_KEYS.RATE_LIMIT(key);
  const now = Date.now();

  // Count and set the fixed window atomically, even on concurrent first hits.
  const [count, ttl] = await redis.eval<[number], [number, number]>(
    `local n = redis.call("INCR", KEYS[1])
     if n == 1 or redis.call("TTL", KEYS[1]) < 0 then
       redis.call("EXPIRE", KEYS[1], ARGV[1])
     end
     return {n, redis.call("TTL", KEYS[1])}`,
    [redisKey],
    [windowSeconds],
  );
  return {
    allowed: count <= maxAttempts,
    remaining: Math.max(0, maxAttempts - count),
    resetAt: now + ttl * 1000,
  };
}
