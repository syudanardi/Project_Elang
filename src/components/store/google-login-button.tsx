"use client";

import { signIn } from "next-auth/react";

export function GoogleLoginButton({ callbackUrl = "/" }: { callbackUrl?: string }) {
  return (
    <button
      type="button"
      onClick={() => signIn("google", { callbackUrl })}
      className="w-full rounded-md border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-neutral-50"
    >
      Continue with Google
    </button>
  );
}
