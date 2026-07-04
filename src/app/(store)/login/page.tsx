import { PageHeader } from "@/components/ui/shell";
import { GoogleLoginButton } from "@/components/store/google-login-button";

type LoginPageProps = {
  searchParams: Promise<{ callbackUrl?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { callbackUrl } = await searchParams;

  return (
    <div className="mx-auto max-w-md">
      <PageHeader
        title="Customer login"
        description="Sign in with Google to checkout and view your orders."
        phase="Phase 3"
      />
      <GoogleLoginButton callbackUrl={callbackUrl ?? "/"} />
    </div>
  );
}
