import Link from "next/link";

import { auth, signOut } from "@/lib/auth";
import { SITE_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Home" },
  { href: "/catalogue", label: "Catalogue" },
  { href: "/cart", label: "Cart" },
  { href: "/orders", label: "Orders" },
];

export async function StoreNav() {
  const session = await auth();

  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
        <Link href="/" className="text-lg font-semibold text-primary">
          {SITE_NAME}
        </Link>
        <nav className="flex flex-wrap items-center gap-4 text-sm">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-primary">
              {link.label}
            </Link>
          ))}
          {session?.user ? (
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/" });
              }}
            >
              <button type="submit" className={cn("hover:text-primary")}>
                Sign out
              </button>
            </form>
          ) : (
            <Link href="/login" className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground">
              Login
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
