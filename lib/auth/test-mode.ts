// Never trust a test flag on a deployment, including preview deployments.
export function isLocalVerificationTest() {
  return (
    process.env.NODE_ENV !== "production" &&
    !process.env.VERCEL &&
    !process.env.VERCEL_ENV &&
    process.env.E2E_SKIP_EMAIL_VERIFICATION === "true"
  );
}
