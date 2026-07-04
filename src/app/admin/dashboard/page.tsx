import Link from "next/link";

import { Card, PageHeader, StatCard } from "@/components/ui/shell";
import { getLowStockCount, getLowStockProducts } from "@/lib/inventory";
import { prisma } from "@/lib/db";

export default async function AdminDashboardPage() {
  const [productCount, orderCount, lowStockCount, lowStockProducts] = await Promise.all([
    prisma.product.count({ where: { isActive: true } }),
    prisma.order.count(),
    getLowStockCount(),
    getLowStockProducts(),
  ]);

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Overview of products, orders, and inventory alerts."
        phase="Phase 2"
      />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active products" value={productCount} />
        <StatCard label="Total orders" value={orderCount} hint="Online + offline" />
        <StatCard
          label="Low stock SKUs"
          value={lowStockCount}
          hint="At or below threshold"
        />
        <StatCard label="Store channels" value="2" hint="Online and in-store" />
      </div>

      <Card>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">Low stock alert</h2>
          {lowStockCount > 0 ? (
            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-danger ring-1 ring-red-200 ring-inset">
              {lowStockCount} item{lowStockCount === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>

        {lowStockProducts.length === 0 ? (
          <p className="text-sm text-muted">No products are currently below their threshold.</p>
        ) : (
          <ul className="divide-y divide-border">
            {lowStockProducts.slice(0, 5).map((product) => (
              <li key={product.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-medium">{product.name}</p>
                  <p className="text-muted">{product.sku}</p>
                </div>
                <p className="text-danger">
                  {product.stock} / {product.lowStockThreshold}
                </p>
              </li>
            ))}
          </ul>
        )}

        <Link href="/admin/inventory/low-stock" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">
          View all low stock →
        </Link>
      </Card>
    </div>
  );
}
