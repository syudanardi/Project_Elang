import Link from "next/link";

import { StoreNav } from "@/components/store/store-nav";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <StoreNav />
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      <footer className="border-t border-border py-8 text-center text-sm text-muted">
        <p>PVC pipes, doors, and roof — online & in-store inventory synced.</p>
        <Link href="/admin/login" className="mt-2 inline-block hover:text-primary">
          Admin
        </Link>
      </footer>
    </>
  );
}
