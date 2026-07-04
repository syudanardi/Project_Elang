"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Role } from "@prisma/client";

import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  adminOnly?: boolean;
};

const navItems: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/products", label: "Products", adminOnly: true },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/offline-sales", label: "Offline sales" },
  { href: "/admin/inventory/restock", label: "Restock" },
  { href: "/admin/inventory/adjust", label: "Adjust", adminOnly: true },
  { href: "/admin/inventory/history", label: "Stock history" },
  { href: "/admin/inventory/low-stock", label: "Low stock" },
  { href: "/admin/inventory/thresholds", label: "Thresholds", adminOnly: true },
  { href: "/admin/analytics", label: "Analytics", adminOnly: true },
];

export function AdminNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const visibleItems = navItems.filter((item) => !item.adminOnly || role === Role.ADMIN);

  return (
    <aside className="w-full border-b border-border bg-card lg:w-60 lg:border-r lg:border-b-0 lg:min-h-screen">
      <div className="border-b border-border px-4 py-4">
        <Link href="/admin/dashboard" className="text-lg font-semibold text-primary">
          Admin
        </Link>
        <p className="mt-1 text-xs text-muted">Role: {role}</p>
      </div>
      <nav className="flex flex-wrap gap-1 p-3 lg:flex-col">
        {visibleItems.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-md px-3 py-2 text-sm transition-colors",
                active ? "bg-blue-50 font-medium text-primary" : "text-foreground hover:bg-neutral-100"
              )}
            >
              {item.label}
            </Link>
          );
        })}
        <Link href="/" className="rounded-md px-3 py-2 text-sm text-muted hover:bg-neutral-100">
          ← Storefront
        </Link>
      </nav>
    </aside>
  );
}
