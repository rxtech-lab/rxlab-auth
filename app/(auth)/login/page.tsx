import { Suspense } from "react";
import { clientPresentation } from "@/lib/oauth/client-presentation";
import { LoginForm } from "@/components/auth/login-form";
import { Loader2 } from "lucide-react";
import { getEnabledSocialProviders } from "@/lib/auth/social/providers";
import {
  filterSocialProviders,
  parseSignInMethods,
} from "@/lib/auth/sign-in-methods";

export const metadata = {
  title: "Sign In - RxLab Auth",
  description: "Sign in to your account",
};

function LoginFormFallback() {
  return (
    <div className="flex items-center justify-center">
      <Loader2 className="size-8 animate-spin text-muted-foreground" />
    </div>
  );
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const { redirect } = await searchParams;
  const client = await clientPresentation(redirect);
  const allowedMethods = parseSignInMethods(client?.signInMethods ?? null);

  const socialProviders = filterSocialProviders(
    getEnabledSocialProviders(),
    allowedMethods,
  );

  return (
    <Suspense fallback={<LoginFormFallback />}>
      <LoginForm
        brand={client?.brand}
        socialProviders={socialProviders}
        passwordEnabled={allowedMethods.password}
        passkeyEnabled={allowedMethods.passkey}
      />
    </Suspense>
  );
}
